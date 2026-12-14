import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  ListItemText,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { FilterAltOff } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { Facets, FindingsQuery, ISSUE_LABELS } from '@/types/types';
import TypeChip from '../TypeChip';

type Props = {
  query: FindingsQuery;
  facets: Facets;
  update: (patch: Partial<FindingsQuery>) => void;
  onClear: () => void;
};

const label = { fontSize: 11, fontWeight: 600, letterSpacing: '.04em', color: COLOR.BLUEGRAY, textTransform: 'uppercase' } as const;

const multiSelectSx = { minWidth: 180, fontSize: 13, '& .MuiSelect-select': { py: '6px' } };

const FindingsFilterBar = ({ query, facets, update, onClear }: Props) => {
  const toggleType = (t: string) =>
    update({ type: query.type.includes(t) ? query.type.filter((v) => v !== t) : [...query.type, t] });

  const hasFilters = query.type.length || query.caseId.length || query.issue.length || query.from || query.to || query.q;

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 3 }}>
      <Box>
        <Typography sx={label}>Type</Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mt: 0.75 }}>
          {facets.types.map((t) => (
            <TypeChip
              key={t.value}
              text={t.value}
              count={t.count}
              selected={query.type.includes(t.value)}
              onClick={() => toggleType(t.value)}
            />
          ))}
        </Box>
      </Box>

      <Box>
        <Typography sx={label}>Case</Typography>
        <Select
          multiple
          size="small"
          displayEmpty
          value={query.caseId}
          onChange={(e) => update({ caseId: e.target.value as string[] })}
          renderValue={(v) => (v.length ? v.map((c) => (c === 'NONE' ? '(no case)' : c)).join(', ') : 'All cases')}
          sx={{ ...multiSelectSx, mt: 0.75 }}
          MenuProps={{ slotProps: { paper: { sx: { maxHeight: 360 } } } }}
        >
          {facets.cases.map((c) => (
            <MenuItem key={c.value} value={c.value} dense>
              <Checkbox size="small" checked={query.caseId.includes(c.value)} sx={{ p: 0.5 }} />
              <ListItemText primary={c.value === 'NONE' ? '(no case)' : c.value} secondary={c.count} />
            </MenuItem>
          ))}
        </Select>
      </Box>

      <Box sx={{ display: 'flex', gap: 1 }}>
        {(['from', 'to'] as const).map((k) => (
          <Box key={k}>
            <Typography sx={label}>{k === 'from' ? 'From' : 'To'}</Typography>
            <TextField
              type="date"
              size="small"
              value={query[k]}
              onChange={(e) => update({ [k]: e.target.value })}
              sx={{ mt: 0.75, '& input': { py: '6px', fontSize: 13, colorScheme: 'dark' } }}
            />
          </Box>
        ))}
      </Box>

      <Box>
        <Typography sx={label}>Data quality</Typography>
        <Select
          multiple
          size="small"
          displayEmpty
          value={query.issue}
          onChange={(e) => update({ issue: e.target.value as string[] })}
          renderValue={(v) => (v.length ? v.map((i) => (i === 'any' ? 'Any issue' : (ISSUE_LABELS[i] ?? i))).join(', ') : 'All findings')}
          sx={{ ...multiSelectSx, minWidth: 200, mt: 0.75 }}
        >
          <MenuItem value="any" dense>
            <Checkbox size="small" checked={query.issue.includes('any')} sx={{ p: 0.5 }} />
            <ListItemText primary="Any issue" />
          </MenuItem>
          {facets.issues.map((i) => (
            <MenuItem key={i.value} value={i.value} dense>
              <Checkbox size="small" checked={query.issue.includes(i.value)} sx={{ p: 0.5 }} />
              <ListItemText primary={ISSUE_LABELS[i.value] ?? i.value} secondary={i.count} />
            </MenuItem>
          ))}
        </Select>
      </Box>

      <FormControlLabel
        control={
          <Checkbox
            size="small"
            checked={query.includeDuplicates}
            onChange={(e) => update({ includeDuplicates: e.target.checked })}
          />
        }
        label={<Typography sx={{ fontSize: 13 }}>Show {facets.duplicates} duplicates</Typography>}
        sx={{ mb: '2px' }}
      />

      {hasFilters ? (
        <Button size="small" startIcon={<FilterAltOff />} onClick={onClear} sx={{ mb: '4px' }}>
          Clear filters
        </Button>
      ) : null}
    </Box>
  );
};

export default FindingsFilterBar;
