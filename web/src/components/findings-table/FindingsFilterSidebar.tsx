import { Box, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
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

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <Typography sx={{ fontSize: 11, fontWeight: 600, letterSpacing: '.04em', color: COLOR.BLUEGRAY, textTransform: 'uppercase', mb: 0.75 }}>
    {children}
  </Typography>
);

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

const FindingsFilterSidebar = ({ query, facets, update, onClear }: Props) => {
  const hasFilters = query.type.length || query.caseId.length || query.issue.length || query.from || query.to || query.q;

  return (
    <Stack
      component="aside"
      spacing={2.25}
      sx={{
        width: 320,
        flexShrink: 0,
        height: '100%',
        overflowY: 'auto',
        px: 3,
        py: 2.5,
        borderRight: `1px solid ${COLOR.BORDER}`,
        backgroundColor: COLOR.SURFACE,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 30 }}>
        <Typography sx={{ color: COLOR.LIGHTGRAY, fontSize: 17, fontWeight: 600 }}>Filters</Typography>
        {hasFilters ? (
          <Button size="small" startIcon={<FilterAltOff />} onClick={onClear} sx={{ py: 0.25 }}>
            Clear all
          </Button>
        ) : null}
      </Box>

      <Box>
        <SectionLabel>Type</SectionLabel>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {facets.types.map((t) => (
            <TypeChip
              key={t.value}
              text={t.value}
              count={t.count}
              selected={query.type.includes(t.value)}
              onClick={() => update({ type: toggle(query.type, t.value) })}
            />
          ))}
        </Box>
      </Box>

      <Box>
        <SectionLabel>
          Cases{query.caseId.length > 0 && ` (${query.caseId.length} selected)`}
        </SectionLabel>
        <Box
          role="group"
          aria-label="Cases"
          sx={{
            maxHeight: 210,
            overflowY: 'auto',
            border: `1px solid ${COLOR.BORDER}`,
            backgroundColor: COLOR.BACKGROUND,
          }}
        >
          {facets.cases.map((c) => {
            const checked = query.caseId.includes(c.value);
            return (
              <Box
                key={c.value}
                component="label"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1,
                  height: 30,
                  cursor: 'pointer',
                  fontSize: 13,
                  backgroundColor: checked ? COLOR.ACCENT_BG : 'transparent',
                  '&:hover': { backgroundColor: checked ? COLOR.ACCENT_BG_HOVER : 'rgba(255, 255, 255, 0.04)' },
                }}
              >
                <Checkbox
                  size="small"
                  checked={checked}
                  onChange={() => update({ caseId: toggle(query.caseId, c.value) })}
                  sx={{ p: 0.25 }}
                />
                <Box component="span" sx={{ flex: 1 }}>
                  {c.value === 'NONE' ? '(no case)' : c.value}
                </Box>
                <Box component="span" sx={{ color: COLOR.BLUEGRAY, fontSize: 12 }}>
                  {c.count}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Box>
        <SectionLabel>Observed</SectionLabel>
        <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
          {(['from', 'to'] as const).map((k) => (
            <TextField
              key={k}
              type="date"
              size="small"
              label={k === 'from' ? 'From' : 'To'}
              value={query[k]}
              onChange={(e) => update({ [k]: e.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ flex: 1, minWidth: 0, '& input': { py: '7px', px: 1.25, fontSize: 13, colorScheme: 'dark' } }}
            />
          ))}
        </Box>
      </Box>

      <Box>
        <SectionLabel>Data quality</SectionLabel>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          <IssueChip label="Any issue" selected={query.issue.includes('any')} onClick={() => update({ issue: toggle(query.issue, 'any') })} />
          {facets.issues.map((i) => (
            <IssueChip
              key={i.value}
              label={ISSUE_LABELS[i.value] ?? i.value}
              count={i.count}
              selected={query.issue.includes(i.value)}
              onClick={() => update({ issue: toggle(query.issue, i.value) })}
            />
          ))}
        </Box>
        <FormControlLabel
          control={
            <Checkbox size="small" checked={query.includeDuplicates} onChange={(e) => update({ includeDuplicates: e.target.checked })} />
          }
          label={<Typography sx={{ fontSize: 13 }}>Show {facets.duplicates} duplicate records</Typography>}
          sx={{ mt: 0.75, mb: -0.5 }}
        />
      </Box>

    </Stack>
  );
};

const IssueChip = ({ label, count, selected, onClick }: { label: string; count?: number; selected: boolean; onClick: () => void }) => (
  <Box
    component="button"
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    sx={{
      font: 'inherit',
      fontSize: 12,
      height: 26,
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      px: 1,
      borderRadius: '6px',
      border: '1px solid',
      borderColor: selected ? COLOR.WARNING : COLOR.BORDER,
      backgroundColor: selected ? COLOR.WARNING_BG : 'transparent',
      color: COLOR.LIGHTGRAY,
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      '&:hover': { borderColor: selected ? COLOR.WARNING : COLOR.BORDER_HOVER },
    }}
  >
    {label}
    {count !== undefined && (
      <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>
        {count}
      </Box>
    )}
  </Box>
);

export default FindingsFilterSidebar;
