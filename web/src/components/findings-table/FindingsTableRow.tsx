import { Box, Checkbox, IconButton, TableCell, TableRow, Tooltip, Typography } from '@mui/material';
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined';
import { OpenInFull, WarningAmberRounded } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { MONO } from '@/theme';
import { Finding, ISSUE_LABELS } from '@/types/types';
import { Highlight } from '../Highlight';
import TypeChip from '../TypeChip';

type Props = {
  finding: Finding;
  terms: string[];
  toggleItem: (finding: Finding) => void;
  isSelected: boolean;
  showActions: boolean;
  onOpen: (finding: Finding) => void;
  onCaseClick: (caseId: string) => void;
};

const fmt = new Intl.DateTimeFormat('et-EE', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Tallinn' });
export const formatObserved = (iso: string | null) => (iso ? fmt.format(new Date(iso)) : '—');

const FindingsTableRow = ({ finding: f, terms, toggleItem, isSelected, showActions, onOpen, onCaseClick }: Props) => (
  <TableRow
    hover
    onClick={() => onOpen(f)}
    sx={{
      cursor: 'pointer',
      backgroundColor: isSelected ? COLOR.GRAY : 'inherit',
      opacity: f.duplicateOf ? 0.55 : 1,
      '& td': { verticalAlign: 'top' },
    }}
  >
    <TableCell width="30px" padding="checkbox" onClick={(e) => e.stopPropagation()}>
      <Checkbox
        data-testid="select-finding-checkbox"
        onChange={() => toggleItem(f)}
        checked={isSelected}
        checkedIcon={<CheckBoxOutlinedIcon htmlColor={COLOR.BOOTSTRAPGREEN} />}
        color={isSelected ? 'success' : 'info'}
        slotProps={{ input: { 'aria-label': `Select ${f.key}` } }}
      />
    </TableCell>

    <TableCell sx={{ fontFamily: MONO, fontSize: 12.5, whiteSpace: 'nowrap' }}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
        <Box component="span" sx={{ textDecoration: f.duplicateOf ? 'line-through' : 'none' }}>
          <Highlight text={f.key} terms={terms} />
        </Box>
        {f.issues.length > 0 && (
          <Tooltip
            arrow
            title={
              <Box component="div" sx={{ whiteSpace: 'pre-line' }}>
                {f.issues.map((i) => ISSUE_LABELS[i] ?? i).join('\n')}
              </Box>
            }
          >
            <Box
              component="span"
              aria-label={`${f.issues.length} data-quality issues`}
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: COLOR.WARNING }}
            >
              <WarningAmberRounded sx={{ fontSize: 16 }} />
              <Typography component="span" variant="body2" sx={{ fontSize: 12 }}>
                {f.issues.length}
              </Typography>
            </Box>
          </Tooltip>
        )}
      </Box>
    </TableCell>

    <TableCell sx={{ whiteSpace: 'nowrap' }}>
      {f.caseIds.length === 0 ? (
        <Typography component="span" sx={{ color: COLOR.BLUEGRAY }}>
          —
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {f.caseIds.map((c) => (
            <Box
              key={c}
              component="button"
              type="button"
              onClick={(e) => (e.stopPropagation(), onCaseClick(c))}
              sx={{
                all: 'unset',
                cursor: 'pointer',
                color: COLOR.ACCENT,
                '&:hover': { textDecoration: 'underline' },
                '&:focus-visible': { outline: `2px solid ${COLOR.ACCENT}` },
              }}
            >
              {c}
            </Box>
          ))}
        </Box>
      )}
    </TableCell>

    <TableCell>
      <TypeChip text={f.type} />
    </TableCell>

    <TableCell sx={{ fontFamily: MONO, fontSize: 12.5, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.entity}>
      <Highlight text={f.entity} terms={terms} />
    </TableCell>

    <TableCell sx={{ whiteSpace: 'nowrap' }} title={f.observedAt ?? ''}>
      {formatObserved(f.observedAt)}
    </TableCell>

    <TableCell sx={{ minWidth: 200, maxWidth: 360, wordBreak: 'break-word' }}>
      <Highlight text={f.notes} terms={terms} />
    </TableCell>

    {showActions && (
      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
        <IconButton size="small" onClick={() => onOpen(f)} aria-label={`Open ${f.key}`}>
          <OpenInFull sx={{ fontSize: 18, color: COLOR.LIGHTGRAY }} />
        </IconButton>
      </TableCell>
    )}
  </TableRow>
);

export default FindingsTableRow;
