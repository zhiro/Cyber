import { Checkbox, TableCell, TableHead, TableRow, TableSortLabel } from '@mui/material';
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined';
import { COLOR } from '@/constants/color';
import { SortKey } from '@/types/types';

type Props = {
  toggleAll: () => void;
  allSelected: boolean;
  someSelected: boolean;
  sort: SortKey;
  order: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
  showActions: boolean;
};

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'id', label: 'ID' },
  { key: 'caseId', label: 'Case' },
  { key: 'type', label: 'Type' },
  { key: 'entity', label: 'Entity' },
  { key: 'observedAt', label: 'Observed' },
  { key: 'notes', label: 'Notes' },
];

export const COLUMN_COUNT = COLUMNS.length + 2; // + checkbox + actions

const FindingsTableHeader = ({ toggleAll, allSelected, someSelected, sort, order, onSort, showActions }: Props) => (
  <TableHead>
    <TableRow>
      <TableCell width="30px" padding="checkbox">
        <Checkbox
          checked={allSelected}
          indeterminate={someSelected && !allSelected}
          onChange={toggleAll}
          checkedIcon={<CheckBoxOutlinedIcon htmlColor={COLOR.BOOTSTRAPGREEN} />}
          slotProps={{ input: { 'aria-label': 'Select all on this page' } }}
        />
      </TableCell>
      {COLUMNS.map((c) => (
        <TableCell key={c.key} sortDirection={sort === c.key ? order : false}>
          <TableSortLabel active={sort === c.key} direction={sort === c.key ? order : 'desc'} onClick={() => onSort(c.key)}>
            {c.label}
          </TableSortLabel>
        </TableCell>
      ))}
      {showActions && <TableCell align="right">Actions</TableCell>}
    </TableRow>
  </TableHead>
);

export default FindingsTableHeader;
