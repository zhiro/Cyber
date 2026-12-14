import { createTheme } from '@mui/material';
import { COLOR } from '@/constants/color';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: COLOR.ACCENT },
    warning: { main: COLOR.WARNING },
    background: { default: COLOR.BACKGROUND, paper: COLOR.SURFACE },
    divider: COLOR.BORDER,
    text: { primary: COLOR.LIGHTGRAY, secondary: COLOR.BLUEGRAY },
  },
  typography: { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontSize: 13 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'html, body, #root': { height: '100%', overflow: 'hidden' },
        // Search-term highlights (built as React <mark> elements by Highlight, never from data)
        mark: { backgroundColor: COLOR.HIGHLIGHT, color: 'inherit', borderRadius: 2, padding: '0 1px' },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: COLOR.BORDER },
        head: { backgroundColor: COLOR.SURFACE, color: COLOR.BLUEGRAY, fontWeight: 600, whiteSpace: 'nowrap' },
      },
    },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: 'none' } } },
  },
});

export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
