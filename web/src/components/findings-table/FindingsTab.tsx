import { useEffect, useState } from 'react';
import { useFacetsQuery, useFindingsQuery } from '@/hooks/useFindings';
import { DEFAULT_QUERY, Finding, FindingsQuery, SortKey } from '@/types/types';
import FindingsTable from './FindingsTable';
import FindingsBulkActions from './FindingsBulkActions';

const SORT_KEYS = new Set<string>(['id', 'caseId', 'entity', 'type', 'sourceUrl', 'observedAt', 'notes']);

// Filters live in the URL so views are shareable and survive reloads.
function readUrl(): FindingsQuery {
  const p = new URLSearchParams(location.search);
  const arr = (k: string) => p.get(k)?.split(',').filter(Boolean) ?? [];
  const sort = p.get('sort') ?? '';
  return {
    ...DEFAULT_QUERY,
    q: p.get('q') ?? '',
    type: arr('type'),
    caseId: arr('caseId'),
    issue: arr('issue'),
    from: p.get('from') ?? '',
    to: p.get('to') ?? '',
    includeDuplicates: p.get('dups') === '1',
    sort: SORT_KEYS.has(sort) ? (sort as SortKey) : DEFAULT_QUERY.sort,
    order: p.get('order') === 'asc' ? 'asc' : 'desc',
    page: Math.max(0, Number(p.get('page')) || 0),
    pageSize: [25, 50, 100].includes(Number(p.get('size'))) ? Number(p.get('size')) : DEFAULT_QUERY.pageSize,
  };
}

function writeUrl(q: FindingsQuery) {
  const p = new URLSearchParams();
  if (q.q) p.set('q', q.q);
  if (q.type.length) p.set('type', q.type.join(','));
  if (q.caseId.length) p.set('caseId', q.caseId.join(','));
  if (q.issue.length) p.set('issue', q.issue.join(','));
  if (q.from) p.set('from', q.from);
  if (q.to) p.set('to', q.to);
  if (q.includeDuplicates) p.set('dups', '1');
  if (q.sort !== DEFAULT_QUERY.sort || q.order !== DEFAULT_QUERY.order) {
    p.set('sort', q.sort);
    p.set('order', q.order);
  }
  if (q.page) p.set('page', String(q.page));
  if (q.pageSize !== DEFAULT_QUERY.pageSize) p.set('size', String(q.pageSize));
  const s = p.toString();
  history.replaceState(null, '', s ? `?${s}` : location.pathname);
}

const FindingsTab = () => {
  const [query, setQuery] = useState<FindingsQuery>(readUrl);
  const [searchText, setSearchText] = useState(query.q);
  const [selected, setSelected] = useState<Map<string, Finding>>(new Map());

  const { data, isLoading, error } = useFindingsQuery(query);
  const { data: facets } = useFacetsQuery(query.includeDuplicates);

  // Any filter change goes back to page 0 unless the patch sets a page itself.
  const update = (patch: Partial<FindingsQuery>) => setQuery((q) => ({ ...q, page: 0, ...patch }));

  // Debounce free-text input so we don't search on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => searchText !== query.q && update({ q: searchText }), 250);
    return () => clearTimeout(t);
  }, [searchText]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => writeUrl(query), [query]);

  return (
    <FindingsTable
      data={data}
      facets={facets}
      isLoading={isLoading}
      error={error}
      query={query}
      searchText={searchText}
      onSearchChange={setSearchText}
      update={update}
      onClearFilters={() => {
        setSearchText('');
        setQuery({ ...DEFAULT_QUERY, includeDuplicates: query.includeDuplicates, pageSize: query.pageSize });
      }}
      showActions
      BulkActions={FindingsBulkActions}
      selected={selected}
      setSelected={setSelected}
    />
  );
};

export default FindingsTab;
