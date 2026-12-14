import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { theme } from '@/theme';
import '@/i18n';
import FindingsTab from '@/components/findings-table/FindingsTab';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <FindingsTab />
    </ThemeProvider>
  </StrictMode>,
);
