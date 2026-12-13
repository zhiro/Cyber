export interface Finding {
  key: string;
  id: string;
  caseId: string | null;
  caseIds: string[];
  entity: string;
  type: string;
  inferredType: string | null;
  sourceUrl: string | null; // only ever a vetted http(s) URL
  sourceRaw: string;
  observedAt: string | null;
  notes: string;
  duplicateOf: string | null;
  issues: string[];
  fixes: string[];
  raw: unknown;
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

export interface Facets {
  types: Facet[];
  cases: Facet[];
  issues: Facet[];
  duplicates: number;
}

export type SortKey = "id" | "caseId" | "entity" | "type" | "sourceUrl" | "observedAt" | "notes";

export interface Query {
  q: string;
  type: string[];
  caseId: string[];
  issue: string[];
  from: string;
  to: string;
  includeDuplicates: boolean;
  sort: SortKey;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}

export function toParams(q: Query): URLSearchParams {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.type.length) p.set("type", q.type.join(","));
  if (q.caseId.length) p.set("caseId", q.caseId.join(","));
  if (q.issue.length) p.set("issue", q.issue.join(","));
  // Date inputs are local days; send exact instants so "to" covers the whole local day.
  if (q.from) p.set("from", new Date(`${q.from}T00:00:00`).toISOString());
  if (q.to) p.set("to", new Date(`${q.to}T23:59:59.999`).toISOString());
  if (q.includeDuplicates) p.set("includeDuplicates", "true");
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

export async function getFacets(includeDuplicates: boolean): Promise<Facets> {
  const res = await fetch(`/api/facets${includeDuplicates ? "?includeDuplicates=true" : ""}`);
  if (!res.ok) throw new Error(`Facets failed: ${res.status}`);
  return res.json();
}

export const ISSUE_LABELS: Record<string, string> = {
  "duplicate-id": "Shared id",
  duplicate: "Duplicate",
  "missing-case": "No case",
  "multiple-cases": "Multiple cases",
  "type-mismatch": "Type mismatch",
  "unknown-type": "Unknown type",
  "missing-source": "No source",
  "unsafe-url": "Unsafe URL",
  "invalid-url": "Invalid URL",
  "invalid-timestamp": "Bad timestamp",
  "html-in-notes": "HTML in notes",
  "suspected-prompt-injection": "Prompt injection?",
};

export const FIX_LABELS: Record<string, string> = {
  "epoch-timestamp": "Epoch timestamp converted to ISO",
  "trimmed-whitespace": "Whitespace trimmed",
  "case-normalized": "Letter case normalised",
  "type-synonym": "Type synonym mapped",
  "html-entities-decoded": "HTML entities decoded",
  "tracking-params-ignored": "Tracking params ignored for de-duplication",
};
