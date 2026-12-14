import { TableCell, TableHead, TableRow, TableSortLabel } from '@mui/material';
import { SortKey } from '@/types/types';
import { useTranslation } from 'react-i18next';

type Props = {
  sort: SortKey;
  order: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
};

const COLUMNS: SortKey[] = ['id', 'caseId', 'type', 'entity', 'observedAt', 'notes'];

export const COLUMN_COUNT = COLUMNS.length;

const FindingsTableHeader = ({ sort, order, onSort }: Props) => {
  const { t } = useTranslation();

  return (
  <TableHead>
    <TableRow>
      {COLUMNS.map((key) => (
        <TableCell key={key} sortDirection={sort === key ? order : false}>
          <TableSortLabel active={sort === key} direction={sort === key ? order : 'desc'} onClick={() => onSort(key)}>
            {t(`Columns.${key}`)}
          </TableSortLabel>
        </TableCell>
      ))}
    </TableRow>
  </TableHead>
  );
};

export default FindingsTableHeader;
