import { ComponentType, Dispatch, SetStateAction, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TablePagination,
  TableRow,
} from '@mui/material';
import { COLOR } from '@/constants/color';
import { Facets, Finding, FindingsQuery, SearchResult, SortKey } from '@/types/types';
import { searchTerms } from '../Highlight';
import FindingsHeaderBar from './FindingsHeaderBar';
import FindingsFilterBar from './FindingsFilterBar';
import FindingsTableHeader, { COLUMN_COUNT } from './FindingsTableHeader';
import FindingsTableRow from './FindingsTableRow';
import FindingDetailDialog from './FindingDetailDialog';

type Props = {
  data: SearchResult | undefined;
  facets: Facets;
  isLoading: boolean;
  error: string | null;
  query: FindingsQuery;
  searchText: string;
  onSearchChange: (term: string) => void;
  update: (patch: Partial<FindingsQuery>) => void;
  onClearFilters: () => void;
  showActions: boolean;
  BulkActions?: ComponentType<{
    selected: Finding[];
    clearSelected: () => void;
  }>;
  // Keyed by finding.key (not object identity): results are refetched per page/search,
  // so the same finding arrives as a new object and must still count as selected.
  selected: Map<string, Finding>;
  setSelected: Dispatch<SetStateAction<Map<string, Finding>>>;
};

const FindingsTable = ({
  data,
  facets,
  isLoading,
  error,
  query,
  searchText,
  onSearchChange,
  update,
  onClearFilters,
  showActions,
  BulkActions,
  selected,
  setSelected,
}: Props) => {
  const [openFinding, setOpenFinding] = useState<Finding | null>(null);
  const items = useMemo(() => data?.items ?? [], [data]);
  const terms = useMemo(() => searchTerms(query.q), [query.q]);

  const toggleItem = (f: Finding) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(f.key)) next.delete(f.key);
      else next.set(f.key, f);
      return next;
    });
  };

  // Selection persists across pages and searches, so an analyst can collect findings from several queries.
  // "All" therefore means all rows on the current page.
  const selectedOnPage = items.filter((f) => selected.has(f.key)).length;
  const allSelected = items.length > 0 && selectedOnPage === items.length;

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (allSelected) items.forEach((f) => next.delete(f.key));
      else items.forEach((f) => next.set(f.key, f));
      return next;
    });
  };

  const onSort = (key: SortKey) =>
    update({ sort: key, order: query.sort === key && query.order === 'desc' ? 'asc' : 'desc', page: query.page });

  return (
    <Stack sx={{ height: '100vh', overflow: 'hidden' }}>
      <Box sx={{ p: 3, pb: 2 }}>
        <FindingsHeaderBar total={data?.total} isLoading={isLoading} searchTerm={searchText} onSearchChange={onSearchChange} />
      </Box>

      <Box sx={{ px: 3, pb: 2 }}>
        <FindingsFilterBar query={query} facets={facets} update={update} onClear={onClearFilters} />
      </Box>

      <Box sx={{ px: 3, pb: 1, display: 'flex', alignItems: 'center', gap: 2, minHeight: 40 }}>
        <ListItemText
          sx={{ flex: '0 0 auto', '& .MuiListItemText-primary': { fontSize: '12px', color: COLOR.BLUEGRAY } }}
          primary={`Selected: ${selected.size}`}
        />
        {BulkActions && selected.size > 0 && (
          <BulkActions selected={[...selected.values()]} clearSelected={() => setSelected(new Map())} />
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mx: 3, mb: 1 }}>
          {error}
        </Alert>
      )}

      <TableContainer sx={{ flex: 1, borderTop: `1px solid ${COLOR.BORDER}` }}>
        <Table stickyHeader size="small">
          <FindingsTableHeader
            toggleAll={toggleAll}
            allSelected={allSelected}
            someSelected={selectedOnPage > 0}
            sort={query.sort}
            order={query.order}
            onSort={onSort}
            showActions={showActions}
          />
          <TableBody>
            {items.map((f) => (
              <FindingsTableRow
                key={f.key}
                finding={f}
                terms={terms}
                toggleItem={toggleItem}
                isSelected={selected.has(f.key)}
                showActions={showActions}
                onOpen={setOpenFinding}
                onCaseClick={(c) => update({ caseId: [c] })}
              />
            ))}
            {data && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} sx={{ textAlign: 'center', py: 6, color: COLOR.BLUEGRAY }}>
                  No findings match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={data?.total ?? 0}
        page={data && query.page * query.pageSize < Math.max(data.total, 1) ? query.page : 0}
        rowsPerPage={query.pageSize}
        rowsPerPageOptions={[25, 50, 100]}
        onPageChange={(_, page) => update({ page })}
        onRowsPerPageChange={(e) => update({ pageSize: Number(e.target.value) })}
        sx={{ borderTop: `1px solid ${COLOR.BORDER}`, backgroundColor: COLOR.SURFACE, flexShrink: 0 }}
      />

      <FindingDetailDialog finding={openFinding} onClose={() => setOpenFinding(null)} />
    </Stack>
  );
};

export default FindingsTable;
