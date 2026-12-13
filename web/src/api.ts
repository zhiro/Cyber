export interface Finding {
  id: string;
  caseId: string;
  entity: string;
  type: string;
  sourceUrl: string;
  observedAt: string;
  notes: string;
}

export interface SearchResult {
  total: number;
  offset: number;
  limit: number;
  items: Finding[];
}

export interface Facet {
  value: string;
  count: number;
}

export interface Query {
  q: string;
  type: string[];
  caseId: string[];
  from: string;
  to: string;
  sort: keyof Finding;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}

export function toParams(q: Query): URLSearchParams {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.type.length) p.set("type", q.type.join(","));
  if (q.caseId.length) p.set("caseId", q.caseId.join(","));
  // Date inputs are local days; send exact instants so "to" covers the whole local day.
  if (q.from) p.set("from", new Date(`${q.from}T00:00:00`).toISOString());
  if (q.to) p.set("to", new Date(`${q.to}T23:59:59.999`).toISOString());
  p.set("sort", q.sort);
  p.set("order", q.order);
  p.set("offset", String(q.page * q.pageSize));
  p.set("limit", String(q.pageSize));
  return p;
}

export async function searchFindings(q: Query, signal?: AbortSignal): Promise<SearchResult> {
  const res = await fetch(`/api/findings?${toParams(q)}`, { signal });
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);
  return res.json();
}

export async function getFacets(): Promise<{ types: Facet[]; cases: Facet[] }> {
  const res = await fetch("/api/facets");
  if (!res.ok) throw new Error(`Facets failed: ${res.status}`);
  return res.json();
}
