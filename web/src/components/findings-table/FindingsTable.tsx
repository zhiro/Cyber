import { useMemo, useState } from 'react';
import { Alert, Box, Stack, Table, TableBody, TableCell, TableContainer, TablePagination, TableRow } from '@mui/material';
import { COLOR } from '@/constants/color';
import { Facets, Finding, FindingsQuery, SearchResult, SortKey } from '@/types/types';
import { searchTerms } from '../Highlight';
import FindingsHeaderBar from './FindingsHeaderBar';
import FindingsFilterSidebar from './FindingsFilterSidebar';
import FindingsTableHeader, { COLUMN_COUNT } from './FindingsTableHeader';
import FindingsTableRow from './FindingsTableRow';
import FindingDetailDialog from './FindingDetailDialog';
import { useTranslation } from 'react-i18next';

type Props = {
  data: SearchResult | undefined;
  facets: Facets;
  isLoading: boolean;
  error: number | null;
  query: FindingsQuery;
  searchText: string;
  onSearchChange: (term: string) => void;
  update: (patch: Partial<FindingsQuery>) => void;
  onClearFilters: () => void;
};

const FindingsTable = ({ data, facets, isLoading, error, query, searchText, onSearchChange, update, onClearFilters }: Props) => {
  const { t } = useTranslation();
  const [openFinding, setOpenFinding] = useState<Finding | null>(null);
  const items = useMemo(() => data?.items ?? [], [data]);
  const terms = useMemo(() => searchTerms(query.q), [query.q]);

  // Sorting keeps the current page; every other change goes back to page 0 (see FindingsTab.update).
  const onSort = (key: SortKey) =>
    update({ sort: key, order: query.sort === key && query.order === 'desc' ? 'asc' : 'desc', page: query.page });

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      <FindingsFilterSidebar query={query} facets={facets} update={update} onClear={onClearFilters} />

      <Stack sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        <Box sx={{ p: 3, pb: 2 }}>
          <FindingsHeaderBar total={data?.total} isLoading={isLoading} searchTerm={searchText} onSearchChange={onSearchChange} />
        </Box>

        {error !== null && (
          <Alert severity="error" sx={{ mx: 3, mb: 1 }}>
            {error === 0 ? t('Findings.networkError') : t('Findings.searchFailed', { status: error })}
          </Alert>
        )}

        <TableContainer sx={{ flex: 1, borderTop: `1px solid ${COLOR.BORDER}` }}>
          <Table stickyHeader size="small">
            <FindingsTableHeader sort={query.sort} order={query.order} onSort={onSort} />
            <TableBody>
              {items.map((f) => (
                <FindingsTableRow
                  key={f.key}
                  finding={f}
                  terms={terms}
                  onOpen={setOpenFinding}
                  onCaseClick={(c) => update({ caseId: [c] })}
                />
              ))}
              {data && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMN_COUNT} sx={{ textAlign: 'center', py: 6, color: COLOR.BLUEGRAY }}>
                    {t('Findings.noResults')}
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
          labelRowsPerPage={t('Pagination.rowsPerPage')}
          labelDisplayedRows={({ from, to, count }) => t('Pagination.displayedRows', { from, to, count })}
          getItemAriaLabel={(type) => t(`Pagination.${type}`)}
          onPageChange={(_, page) => update({ page })}
          onRowsPerPageChange={(e) => update({ pageSize: Number(e.target.value) })}
          sx={{ borderTop: `1px solid ${COLOR.BORDER}`, backgroundColor: COLOR.SURFACE, flexShrink: 0 }}
        />
      </Stack>

      <FindingDetailDialog finding={openFinding} onClose={() => setOpenFinding(null)} />
    </Box>
  );
};

export default FindingsTable;
