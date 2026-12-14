import { Box, InputAdornment, TextField } from '@mui/material';
import { Search } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { useTranslation } from 'react-i18next';

type Props = {
  value: string;
  onChange: (value: string) => void;
};

const SearchField = ({ value, onChange }: Props) => {
  const { t } = useTranslation();

  return (
  <TextField
    id="findings-search"
    type="search"
    variant="standard"
    fullWidth
    size="small"
    autoFocus
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={t('Search.placeholder')}
    sx={{
      pb: '6px',
      '& .MuiInput-root': {
        px: 1,
        color: COLOR.LIGHTGRAY,
        caretColor: COLOR.LIGHTGRAY,
        '&:before': { borderColor: COLOR.DARKSLATEGRAY },
        '&:after': { borderColor: COLOR.ACCENT },
        ':hover:not(.Mui-focused)': { '&:before': { borderColor: COLOR.DARKSLATEGRAY } },
      },
      '& .MuiInput-underline:after': { transition: 'none' },
    }}
    label={<Box sx={{ pl: 1, color: COLOR.BLUEGRAY }}>{t('General.search').toUpperCase()}</Box>}
    slotProps={{
      inputLabel: { shrink: true },
      input: {
        endAdornment: (
          <InputAdornment position="end">
            <Search sx={{ fontWeight: 300, color: COLOR.BLUEGRAY }} />
          </InputAdornment>
        ),
      },
    }}
  />
  );
};

export default SearchField;
