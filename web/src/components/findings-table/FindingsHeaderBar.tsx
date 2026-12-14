import { Box, CircularProgress, Stack, Typography } from '@mui/material';
import { COLOR } from '@/constants/color';
import SearchField from '../SearchField';

type Props = {
  total: number | undefined;
  isLoading: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
};

const FindingsHeaderBar = ({ total, isLoading, searchTerm, onSearchChange }: Props) => (
  <Stack
    direction="row"
    sx={{
      justifyContent: 'space-between',
      alignItems: 'center',
    }}
  >
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-end',
        borderBottom: `1px solid ${COLOR.DARKSLATEGRAY}`,
        width: '100%',
        gap: '80px',
        pb: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Typography
          data-testid="findings-header-title"
          sx={{
            color: COLOR.BLUEGRAY,
            fontSize: '32px',
            display: 'inline-block',
            whiteSpace: 'nowrap',
          }}
        >
          Findings ({total === undefined ? '…' : total.toLocaleString()})
        </Typography>
        {isLoading && <CircularProgress size={18} sx={{ color: COLOR.BLUEGRAY }} />}
      </Box>
      <SearchField value={searchTerm} onChange={onSearchChange} />
    </Box>
  </Stack>
);

export default FindingsHeaderBar;
