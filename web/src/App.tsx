import { useEffect, useState } from "react";
import { getFacets, searchFindings, type Facet, type Finding, type Query, type SearchResult } from "./api";

const DEFAULT: Query = { q: "", type: [], caseId: [], from: "", to: "", sort: "observedAt", order: "desc", page: 0, pageSize: 25 };

const COLUMNS: { key: keyof Finding; label: string }[] = [
  { key: "id", label: "ID" },
  { key: "caseId", label: "Case" },
  { key: "type", label: "Type" },
  { key: "entity", label: "Entity" },
  { key: "observedAt", label: "Observed" },
  { key: "notes", label: "Notes" },
];

// Keep filters in the URL so views are shareable and survive reloads.
function readUrl(): Query {
  const p = new URLSearchParams(location.search);
  const arr = (k: string) => p.get(k)?.split(",").filter(Boolean) ?? [];
  return {
    ...DEFAULT,
    q: p.get("q") ?? "",
    type: arr("type"),
    caseId: arr("caseId"),
    from: p.get("from") ?? "",
    to: p.get("to") ?? "",
    sort: (p.get("sort") as Query["sort"]) ?? DEFAULT.sort,
    order: p.get("order") === "asc" ? "asc" : "desc",
    page: Number(p.get("page")) || 0,
  };
}

function writeUrl(q: Query) {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.type.length) p.set("type", q.type.join(","));
  if (q.caseId.length) p.set("caseId", q.caseId.join(","));
  if (q.from) p.set("from", q.from);
  if (q.to) p.set("to", q.to);
  if (q.sort !== DEFAULT.sort || q.order !== DEFAULT.order) {
    p.set("sort", q.sort);
    p.set("order", q.order);
  }
  if (q.page) p.set("page", String(q.page));
  const s = p.toString();
  history.replaceState(null, "", s ? `?${s}` : location.pathname);
}

const fmt = new Intl.DateTimeFormat("et-EE", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Tallinn" });

export default function App() {
  const [query, setQuery] = useState<Query>(readUrl);
  const [text, setText] = useState(query.q);
  const [data, setData] = useState<SearchResult | null>(null);
  const [facets, setFacets] = useState<{ types: Facet[]; cases: Facet[] }>({ types: [], cases: [] });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Finding | null>(null);

  const update = (patch: Partial<Query>) => setQuery((q) => ({ ...q, page: 0, ...patch }));

  useEffect(() => {
    getFacets().then(setFacets).catch((e) => setError(String(e)));
  }, []);

  // Debounce free-text input.
  useEffect(() => {
    const t = setTimeout(() => text !== query.q && update({ q: text }), 250);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    writeUrl(query);
    const ctrl = new AbortController();
    setLoading(true);
    searchFindings(query, ctrl.signal)
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e) => e.name !== "AbortError" && setError(String(e)))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [query]);

  const toggle = (key: "type" | "caseId", value: string) =>
    update({ [key]: query[key].includes(value) ? query[key].filter((v) => v !== value) : [...query[key], value] });

  const sortBy = (key: keyof Finding) =>
    setQuery((q) => ({ ...q, sort: key, order: q.sort === key && q.order === "desc" ? "asc" : "desc" }));

  const pages = data ? Math.max(1, Math.ceil(data.total / query.pageSize)) : 1;
  const hasFilters = query.q || query.type.length || query.caseId.length || query.from || query.to;

  return (
    <div className="layout">
      <aside className="filters">
        <h1>OSINT Findings</h1>

        <label className="field">
          <span>Search</span>
          <input type="search" placeholder="entity, notes, URL, id…" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        </label>

        <fieldset>
          <legend>Type</legend>
          <div className="chips">
            {facets.types.map((t) => (
              <button key={t.value} className={query.type.includes(t.value) ? "chip on" : "chip"} onClick={() => toggle("type", t.value)}>
                {t.value} <small>{t.count}</small>
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>Cases {query.caseId.length > 0 && `(${query.caseId.length})`}</span>
          <select
            multiple
            size={8}
            value={query.caseId}
            onChange={(e) => update({ caseId: [...e.target.selectedOptions].map((o) => o.value) })}
          >
            {facets.cases.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value} ({c.count})
              </option>
            ))}
          </select>
        </label>

        <div className="row">
          <label className="field">
            <span>From</span>
            <input type="date" value={query.from} onChange={(e) => update({ from: e.target.value })} />
          </label>
          <label className="field">
            <span>To</span>
            <input type="date" value={query.to} onChange={(e) => update({ to: e.target.value })} />
          </label>
        </div>

        {hasFilters && (
          <button
            className="link"
            onClick={() => {
              setText("");
              setQuery(DEFAULT);
            }}
          >
            Clear all filters
          </button>
        )}
      </aside>

      <main>
        <div className="toolbar">
          <span>{data ? `${data.total.toLocaleString()} findings` : "…"}</span>
          {loading && <span className="muted">loading…</span>}
          {error && <span className="error">{error}</span>}
          <span className="spacer" />
          <select value={query.pageSize} onChange={(e) => update({ pageSize: Number(e.target.value) })}>
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.key} onClick={() => sortBy(c.key)} aria-sort={query.sort === c.key ? (query.order === "asc" ? "ascending" : "descending") : "none"}>
                    {c.label}
                    {query.sort === c.key && <span className="arrow">{query.order === "asc" ? "▲" : "▼"}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((f) => (
                <tr key={f.id} onClick={() => setSelected(f)} className={selected?.id === f.id ? "sel" : ""}>
                  <td className="mono">{f.id}</td>
                  <td>
                    <button className="link" onClick={(e) => (e.stopPropagation(), update({ caseId: [f.caseId] }))}>
                      {f.caseId}
                    </button>
                  </td>
                  <td>
                    <span className={`tag t-${f.type}`}>{f.type}</span>
                  </td>
                  <td className="mono entity" title={f.entity}>
                    {f.entity}
                  </td>
                  <td title={f.observedAt}>{fmt.format(new Date(f.observedAt))}</td>
                  <td className="notes">{f.notes}</td>
                </tr>
              ))}
              {data?.items.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className="empty">
                    No findings match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <button disabled={query.page === 0} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}>
            ← Prev
          </button>
          <span>
            Page {query.page + 1} of {pages}
          </span>
          <button disabled={query.page + 1 >= pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}>
            Next →
          </button>
        </div>
      </main>

      {selected && (
        <aside className="detail">
          <button className="close" onClick={() => setSelected(null)} aria-label="Close">
            ×
          </button>
          <h2 className="mono">{selected.id}</h2>
          <dl>
            <dt>Case</dt>
            <dd>{selected.caseId}</dd>
            <dt>Type</dt>
            <dd>{selected.type}</dd>
            <dt>Entity</dt>
            <dd className="mono wrap">{selected.entity}</dd>
            <dt>Observed</dt>
            <dd>
              {fmt.format(new Date(selected.observedAt))}
              <div className="muted mono">{selected.observedAt}</div>
            </dd>
            <dt>Source</dt>
            <dd className="wrap">
              <a href={selected.sourceUrl} target="_blank" rel="noopener noreferrer">
                {selected.sourceUrl}
              </a>
            </dd>
            <dt>Notes</dt>
            <dd>{selected.notes || <span className="muted">—</span>}</dd>
          </dl>
        </aside>
      )}
    </div>
  );
}
