import { Box, Button, Dialog, DialogActions, DialogContent, IconButton, Typography } from '@mui/material';
import { Close, OpenInNew, TravelExploreOutlined, WarningAmberRounded } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { MONO } from '@/theme';
import { FIX_LABELS, Finding, ISSUE_LABELS } from '@/types/types';
import TypeChip from '../TypeChip';
import { formatObserved } from './FindingsTableRow';

type Props = {
  finding: Finding | null;
  onClose: () => void;
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 2, py: 1, borderBottom: `1px solid ${COLOR.GRAY}` }}>
    <Typography sx={{ fontSize: 11, fontWeight: 600, letterSpacing: '.04em', color: COLOR.BLUEGRAY, textTransform: 'uppercase', pt: '2px' }}>
      {label}
    </Typography>
    <Box sx={{ minWidth: 0, wordBreak: 'break-word' }}>{children}</Box>
  </Box>
);

const Callout = ({ tone, title, items }: { tone: 'warn' | 'info'; title: string; items: React.ReactNode[] }) => (
  <Box
    sx={{
      mt: 2,
      p: 1.5,
      border: '1px solid',
      borderColor: tone === 'warn' ? COLOR.WARNING : COLOR.BORDER,
      backgroundColor: tone === 'warn' ? COLOR.WARNING_BG : 'transparent',
      fontSize: 13,
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontWeight: 600, color: tone === 'warn' ? COLOR.WARNING : COLOR.BLUEGRAY }}>
      {tone === 'warn' && <WarningAmberRounded sx={{ fontSize: 18 }} />}
      {title}
    </Box>
    <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5 }}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Box>
  </Box>
);

const FindingDetailDialog = ({ finding: f, onClose }: Props) => (
  <Dialog
    open={f !== null}
    onClose={onClose}
    maxWidth={false}
    slotProps={{
      paper: {
        sx: {
          width: 640,
          maxWidth: 'calc(100vw - 32px)',
          m: 0,
          backgroundColor: COLOR.BACKGROUND,
          backgroundImage: 'none',
          border: `1px solid ${COLOR.BORDER}`,
          borderRadius: 0,
        },
      },
    }}
  >
    {f && (
      <>
        <Box
          sx={{
            height: 56,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            backgroundColor: COLOR.SURFACE,
            borderBottom: `1px solid ${COLOR.BORDER}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TravelExploreOutlined sx={{ fontSize: 20, color: '#ffffff' }} />
            <Typography sx={{ fontFamily: MONO }}>{f.key}</Typography>
          </Box>
          <IconButton
            onClick={onClose}
            aria-label="Close"
            size="small"
            sx={{ color: '#ffffff', padding: '4px', '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.08)' } }}
          >
            <Close sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2 }}>
          {f.issues.length > 0 && (
            <Callout
              tone="warn"
              title="Data-quality issues"
              items={f.issues.map((i) => (
                <>
                  {ISSUE_LABELS[i] ?? i}
                  {i === 'duplicate' && f.duplicateOf && (
                    <>
                      {' '}of <Box component="span" sx={{ fontFamily: MONO }}>{f.duplicateOf}</Box>
                    </>
                  )}
                  {i === 'type-mismatch' && f.inferredType && <> (looks like {f.inferredType})</>}
                </>
              ))}
            />
          )}

          <Box sx={{ mt: f.issues.length ? 2 : 0 }}>
            <Field label="Case">
              {f.caseIds.length ? f.caseIds.join(', ') : <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>none</Box>}
            </Field>
            <Field label="Type">
              <TypeChip text={f.type} />
            </Field>
            <Field label="Entity">
              <Box sx={{ fontFamily: MONO, fontSize: 13, wordBreak: 'break-all' }}>{f.entity}</Box>
            </Field>
            <Field label="Observed">
              {formatObserved(f.observedAt)}
              {f.observedAt && <Box sx={{ fontFamily: MONO, fontSize: 12, color: COLOR.BLUEGRAY }}>{f.observedAt}</Box>}
            </Field>
            <Field label="Source">
              {f.sourceUrl ? (
                <Box
                  component="a"
                  href={f.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  referrerPolicy="no-referrer"
                  sx={{ color: COLOR.ACCENT, wordBreak: 'break-all' }}
                >
                  {f.sourceUrl}
                </Box>
              ) : f.sourceRaw ? (
                <>
                  <Box component="code" sx={{ fontFamily: MONO, fontSize: 12, wordBreak: 'break-all' }}>
                    {f.sourceRaw}
                  </Box>{' '}
                  <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>(not linked)</Box>
                </>
              ) : (
                <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>none</Box>
              )}
            </Field>
            <Field label="Notes">{f.notes || <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>—</Box>}</Field>
          </Box>

          {f.fixes.length > 0 && (
            <Callout tone="info" title="Normalised on import" items={f.fixes.map((x) => FIX_LABELS[x] ?? x)} />
          )}

          <Box component="details" sx={{ mt: 2, fontSize: 13, '& summary': { cursor: 'pointer', color: COLOR.BLUEGRAY } }}>
            <summary>Original record</summary>
            <Box
              component="pre"
              sx={{ m: 0, mt: 1, p: 1, backgroundColor: COLOR.SURFACE, fontFamily: MONO, fontSize: 11.5, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
            >
              {JSON.stringify(f.raw, null, 2)}
            </Box>
          </Box>
        </DialogContent>

        <DialogActions disableSpacing sx={{ width: '100%', height: '56px', p: 0, backgroundColor: COLOR.SURFACE, display: 'flex' }}>
          <Button sx={{ flex: 1, height: '56px', border: `1px solid ${COLOR.BORDER}`, borderRadius: 0, color: COLOR.LIGHTGRAY }} onClick={onClose}>
            <Typography>Close</Typography>
          </Button>
          <Button
            component="a"
            href={f.sourceUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer nofollow"
            disabled={!f.sourceUrl}
            endIcon={<OpenInNew />}
            sx={{
              flex: 1,
              height: '56px',
              border: `1px solid ${COLOR.BORDER}`,
              backgroundColor: COLOR.ACCENT,
              color: '#ffffff',
              borderRadius: 0,
              '&:hover': { backgroundColor: COLOR.ACCENT_HOVER },
              '&.Mui-disabled': { backgroundColor: COLOR.GRAY, color: COLOR.BLUEGRAY },
            }}
          >
            <Typography>Open source</Typography>
          </Button>
        </DialogActions>
      </>
    )}
  </Dialog>
);

export default FindingDetailDialog;
