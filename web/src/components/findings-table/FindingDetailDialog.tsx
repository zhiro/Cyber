import { Box, Button, Dialog, DialogActions, DialogContent, IconButton, Typography } from '@mui/material';
import { Close, OpenInNew, TravelExploreOutlined, WarningAmberRounded } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { MONO } from '@/theme';
import { Finding } from '@/types/types';
import { fixLabel, issueLabel } from '@/i18n/labels';
import { Trans, useTranslation } from 'react-i18next';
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

const FindingDetailDialog = ({ finding: f, onClose }: Props) => {
  const { t } = useTranslation();
  const muted = (text: string) => <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>{text}</Box>;

  return (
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
            aria-label={t('General.close')}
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
              title={t('Detail.issues')}
              items={f.issues.map((i) =>
                i === 'duplicate' && f.duplicateOf ? (
                  <Trans
                    i18nKey="Detail.duplicateOf"
                    values={{ key: f.duplicateOf }}
                    components={{ mono: <Box component="span" sx={{ fontFamily: MONO }} /> }}
                  />
                ) : i === 'type-mismatch' && f.inferredType ? (
                  t('Detail.typeMismatch', { type: f.inferredType })
                ) : (
                  issueLabel(t, i)
                ),
              )}
            />
          )}

          <Box sx={{ mt: f.issues.length ? 2 : 0 }}>
            <Field label={t('Columns.caseId')}>
              {f.caseIds.length ? f.caseIds.join(', ') : muted(t('General.none'))}
            </Field>
            <Field label={t('Columns.type')}>
              <TypeChip text={f.type} />
            </Field>
            <Field label={t('Columns.entity')}>
              <Box sx={{ fontFamily: MONO, fontSize: 13, wordBreak: 'break-all' }}>{f.entity}</Box>
            </Field>
            <Field label={t('Columns.observedAt')}>
              {formatObserved(f.observedAt)}
              {f.observedAt && <Box sx={{ fontFamily: MONO, fontSize: 12, color: COLOR.BLUEGRAY }}>{f.observedAt}</Box>}
            </Field>
            <Field label={t('Columns.sourceUrl')}>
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
                  {muted(t('Detail.notLinked'))}
                </>
              ) : (
                muted(t('General.none'))
              )}
            </Field>
            <Field label={t('Columns.notes')}>{f.notes || muted(t('General.empty'))}</Field>
          </Box>

          {f.fixes.length > 0 && (
            <Callout tone="info" title={t('Detail.fixes')} items={f.fixes.map((x) => fixLabel(t, x))} />
          )}

          <Box component="details" sx={{ mt: 2, fontSize: 13, '& summary': { cursor: 'pointer', color: COLOR.BLUEGRAY } }}>
            <summary>{t('Detail.originalRecord')}</summary>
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
            <Typography>{t('General.close')}</Typography>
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
            <Typography>{t('Detail.openSource')}</Typography>
          </Button>
        </DialogActions>
      </>
    )}
  </Dialog>
  );
};

export default FindingDetailDialog;
