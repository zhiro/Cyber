import { useEffect, useState } from 'react';
import { Facets, FindingsQuery, SearchResult } from '@/types/types';

export function toParams(q: FindingsQuery): URLSearchParams {
  const p = new URLSearchParams();
  if (q.q) p.set('q', q.q);
  if (q.type.length) p.set('type', q.type.join(','));
  if (q.caseId.length) p.set('caseId', q.caseId.join(','));
  if (q.issue.length) p.set('issue', q.issue.join(','));
  // Date inputs are local days; send exact instants so "to" covers the whole local day.
  if (q.from) p.set('from', new Date(`${q.from}T00:00:00`).toISOString());
  if (q.to) p.set('to', new Date(`${q.to}T23:59:59.999`).toISOString());
  if (q.includeDuplicates) p.set('includeDuplicates', 'true');
  p.set('sort', q.sort);
  p.set('order', q.order);
  p.set('offset', String(q.page * q.pageSize));
  p.set('limit', String(q.pageSize));
  return p;
}

/** Search findings on the server. Stale requests are aborted when the query changes. */
export function useFindingsQuery(query: FindingsQuery) {
  const [data, setData] = useState<SearchResult | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  // null = ok, 0 = network error, otherwise the HTTP status. The UI turns this into translated text.
  const [error, setError] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setIsLoading(true);
    fetch(`/api/findings?${toParams(query)}`, { signal: ctrl.signal })
      .then((res) => {
        if (!res.ok) throw Object.assign(new Error('search failed'), { status: res.status });
        return res.json() as Promise<SearchResult>;
      })
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e: Error & { status?: number }) => e.name !== 'AbortError' && setError(e.status ?? 0))
      .finally(() => !ctrl.signal.aborted && setIsLoading(false));
    return () => ctrl.abort();
  }, [query]);

  return { data, isLoading, error };
}

export function useFacetsQuery(includeDuplicates: boolean) {
  const [data, setData] = useState<Facets>({ types: [], cases: [], issues: [], duplicates: 0 });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/facets${includeDuplicates ? '?includeDuplicates=true' : ''}`, { signal: ctrl.signal })
      .then((res) => res.json() as Promise<Facets>)
      .then(setData)
      .catch(() => {});
    return () => ctrl.abort();
  }, [includeDuplicates]);

  return { data };
}
