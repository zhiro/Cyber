import { TableCell, TableHead, TableRow, TableSortLabel } from '@mui/material';
import { SortKey } from '@/types/types';

type Props = {
  sort: SortKey;
  order: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
};

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'id', label: 'ID' },
  { key: 'caseId', label: 'Case' },
  { key: 'type', label: 'Type' },
  { key: 'entity', label: 'Entity' },
  { key: 'observedAt', label: 'Observed' },
  { key: 'notes', label: 'Notes' },
];

export const COLUMN_COUNT = COLUMNS.length;

const FindingsTableHeader = ({ sort, order, onSort }: Props) => (
  <TableHead>
    <TableRow>
      {COLUMNS.map((c) => (
        <TableCell key={c.key} sortDirection={sort === c.key ? order : false}>
          <TableSortLabel active={sort === c.key} direction={sort === c.key ? order : 'desc'} onClick={() => onSort(c.key)}>
            {c.label}
          </TableSortLabel>
        </TableCell>
      ))}
    </TableRow>
  </TableHead>
);

export default FindingsTableHeader;
