import { useEffect, useMemo, useState } from "react";
import {
  FIX_LABELS,
  getFacets,
  ISSUE_LABELS,
  searchFindings,
  type Facets,
  type Finding,
  type Query,
  type SearchResult,
  type SortKey,
} from "./api";
import { Highlight, searchTerms } from "./Highlight";

const DEFAULT: Query = {
  q: "",
  type: [],
  caseId: [],
  issue: [],
  from: "",
  to: "",
  includeDuplicates: false,
  sort: "observedAt",
  order: "desc",
  page: 0,
  pageSize: 25,
};

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "id", label: "ID" },
  { key: "caseId", label: "Case" },
  { key: "type", label: "Type" },
  { key: "entity", label: "Entity" },
  { key: "observedAt", label: "Observed" },
  { key: "notes", label: "Notes" },
];
const SORT_KEYS = new Set<string>(COLUMNS.map((c) => c.key).concat("sourceUrl"));

// Keep filters in the URL so views are shareable and survive reloads.
function readUrl(): Query {
  const p = new URLSearchParams(location.search);
  const arr = (k: string) => p.get(k)?.split(",").filter(Boolean) ?? [];
  const sort = p.get("sort") ?? "";
  return {
    ...DEFAULT,
    q: p.get("q") ?? "",
    type: arr("type"),
    caseId: arr("caseId"),
    issue: arr("issue"),
    from: p.get("from") ?? "",
    to: p.get("to") ?? "",
    includeDuplicates: p.get("dups") === "1",
    sort: SORT_KEYS.has(sort) ? (sort as SortKey) : DEFAULT.sort,
    order: p.get("order") === "asc" ? "asc" : "desc",
    page: Math.max(0, Number(p.get("page")) || 0),
  };
}

function writeUrl(q: Query) {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.type.length) p.set("type", q.type.join(","));
  if (q.caseId.length) p.set("caseId", q.caseId.join(","));
  if (q.issue.length) p.set("issue", q.issue.join(","));
  if (q.from) p.set("from", q.from);
  if (q.to) p.set("to", q.to);
  if (q.includeDuplicates) p.set("dups", "1");
  if (q.sort !== DEFAULT.sort || q.order !== DEFAULT.order) {
    p.set("sort", q.sort);
    p.set("order", q.order);
  }
  if (q.page) p.set("page", String(q.page));
  const s = p.toString();
  history.replaceState(null, "", s ? `?${s}` : location.pathname);
}

const fmt = new Intl.DateTimeFormat("et-EE", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Tallinn" });
const fmtDate = (iso: string | null) => (iso ? fmt.format(new Date(iso)) : "—");

export default function App() {
  const [query, setQuery] = useState<Query>(readUrl);
  const [text, setText] = useState(query.q);
  const [data, setData] = useState<SearchResult | null>(null);
  const [facets, setFacets] = useState<Facets>({ types: [], cases: [], issues: [], duplicates: 0 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Finding | null>(null);
  const terms = useMemo(() => searchTerms(query.q), [query.q]);

  const update = (patch: Partial<Query>) => setQuery((q) => ({ ...q, page: 0, ...patch }));

  useEffect(() => {
    getFacets(query.includeDuplicates).then(setFacets).catch((e) => setError(String(e)));
  }, [query.includeDuplicates]);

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

  const toggle = (key: "type" | "caseId" | "issue", value: string) =>
    update({ [key]: query[key].includes(value) ? query[key].filter((v) => v !== value) : [...query[key], value] });

  const sortBy = (key: SortKey) =>
    setQuery((q) => ({ ...q, sort: key, order: q.sort === key && q.order === "desc" ? "asc" : "desc" }));

  const pages = data ? Math.max(1, Math.ceil(data.total / query.pageSize)) : 1;
  const hasFilters = query.q || query.type.length || query.caseId.length || query.issue.length || query.from || query.to;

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
                {c.value === "NONE" ? "(no case)" : c.value} ({c.count})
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

        <fieldset>
          <legend>Data quality</legend>
          <div className="chips">
            <button className={query.issue.includes("any") ? "chip warn on" : "chip warn"} onClick={() => toggle("issue", "any")}>
              any issue
            </button>
            {facets.issues.map((i) => (
              <button
                key={i.value}
                className={query.issue.includes(i.value) ? "chip warn on" : "chip warn"}
                onClick={() => toggle("issue", i.value)}
              >
                {ISSUE_LABELS[i.value] ?? i.value} <small>{i.count}</small>
              </button>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={query.includeDuplicates} onChange={(e) => update({ includeDuplicates: e.target.checked })} />
            Show {facets.duplicates} duplicate records
          </label>
        </fieldset>

        {hasFilters && (
          <button
            className="link"
            onClick={() => {
              setText("");
              setQuery({ ...DEFAULT, includeDuplicates: query.includeDuplicates });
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
                  <th
                    key={c.key}
                    onClick={() => sortBy(c.key)}
                    aria-sort={query.sort === c.key ? (query.order === "asc" ? "ascending" : "descending") : "none"}
                  >
                    {c.label}
                    {query.sort === c.key && <span className="arrow">{query.order === "asc" ? "▲" : "▼"}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((f) => (
                <tr
                  key={f.key}
                  onClick={() => setSelected(f)}
                  className={[selected?.key === f.key && "sel", f.duplicateOf && "dup"].filter(Boolean).join(" ")}
                >
                  <td className="mono idcell">
                    <Highlight text={f.key} terms={terms} />
                    {f.issues.length > 0 && (
                      <span className="badge" title={f.issues.map((i) => ISSUE_LABELS[i] ?? i).join(", ")}>
                        ⚠ {f.issues.length}
                      </span>
                    )}
                  </td>
                  <td>
                    {f.caseIds.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      f.caseIds.map((c) => (
                        <button key={c} className="link case" onClick={(e) => (e.stopPropagation(), update({ caseId: [c] }))}>
                          {c}
                        </button>
                      ))
                    )}
                  </td>
                  <td>
                    <span className={`tag t-${f.type}`}>{f.type}</span>
                  </td>
                  <td className="mono entity" title={f.entity}>
                    <Highlight text={f.entity} terms={terms} />
                  </td>
                  <td title={f.observedAt ?? ""}>{fmtDate(f.observedAt)}</td>
                  <td className="notes">
                    <Highlight text={f.notes} terms={terms} />
                  </td>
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

      {selected && <Detail f={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Detail({ f, onClose }: { f: Finding; onClose: () => void }) {
  return (
    <aside className="detail">
      <button className="close" onClick={onClose} aria-label="Close">
        ×
      </button>
      <h2 className="mono">{f.key}</h2>

      {f.issues.length > 0 && (
        <div className="callout warn">
          <strong>Data-quality issues</strong>
          <ul>
            {f.issues.map((i) => (
              <li key={i}>
                {ISSUE_LABELS[i] ?? i}
                {i === "duplicate" && f.duplicateOf && <> of <span className="mono">{f.duplicateOf}</span></>}
                {i === "type-mismatch" && f.inferredType && <> (looks like {f.inferredType})</>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl>
        <dt>Case</dt>
        <dd>{f.caseIds.length ? f.caseIds.join(", ") : <span className="muted">none</span>}</dd>
        <dt>Type</dt>
        <dd>{f.type}</dd>
        <dt>Entity</dt>
        <dd className="mono wrap">{f.entity}</dd>
        <dt>Observed</dt>
        <dd>
          {fmtDate(f.observedAt)}
          {f.observedAt && <div className="muted mono">{f.observedAt}</div>}
        </dd>
        <dt>Source</dt>
        <dd className="wrap">
          {f.sourceUrl ? (
            <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer">
              {f.sourceUrl}
            </a>
          ) : f.sourceRaw ? (
            <>
              <code>{f.sourceRaw}</code> <span className="muted">(not linked)</span>
            </>
          ) : (
            <span className="muted">none</span>
          )}
        </dd>
        <dt>Notes</dt>
        <dd className="wrap">{f.notes || <span className="muted">—</span>}</dd>
      </dl>

      {f.fixes.length > 0 && (
        <div className="callout">
          <strong>Normalised on import</strong>
          <ul>
            {f.fixes.map((x) => (
              <li key={x}>{FIX_LABELS[x] ?? x}</li>
            ))}
          </ul>
        </div>
      )}

      <details>
        <summary>Original record</summary>
        <pre>{JSON.stringify(f.raw, null, 2)}</pre>
      </details>
    </aside>
  );
}
