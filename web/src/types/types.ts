export type Finding = {
  key: string; // unique per record (ids collide in the source data: F-10401, F-10401#2)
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
};

export type SearchResult = {
  total: number;
  offset: number;
  limit: number;
  items: Finding[];
};

export type Facet = { value: string; count: number };

export type Facets = {
  types: Facet[];
  cases: Facet[];
  issues: Facet[];
  duplicates: number;
};

export type SortKey = 'id' | 'caseId' | 'entity' | 'type' | 'sourceUrl' | 'observedAt' | 'notes';

export type FindingsQuery = {
  q: string;
  type: string[];
  caseId: string[];
  issue: string[];
  from: string;
  to: string;
  includeDuplicates: boolean;
  sort: SortKey;
  order: 'asc' | 'desc';
  page: number;
  pageSize: number;
};

export const DEFAULT_QUERY: FindingsQuery = {
  q: '',
  type: [],
  caseId: [],
  issue: [],
  from: '',
  to: '',
  includeDuplicates: false,
  sort: 'observedAt',
  order: 'desc',
  page: 0,
  pageSize: 25,
};
