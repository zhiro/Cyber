import { Box, InputAdornment, TextField } from '@mui/material';
import { Search } from '@mui/icons-material';
import { COLOR } from '@/constants/color';

type Props = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
};

const SearchField = ({ value, onChange, label = 'Search' }: Props) => (
  <TextField
    id="findings-search"
    type="search"
    variant="standard"
    fullWidth
    size="small"
    autoFocus
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder="entity, notes, URL, id… (ET/EN)"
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
    label={<Box sx={{ pl: 1, color: COLOR.BLUEGRAY }}>{label.toUpperCase()}</Box>}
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

export default SearchField;
