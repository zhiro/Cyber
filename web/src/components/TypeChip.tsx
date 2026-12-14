import { Box } from '@mui/material';
import { COLOR, TYPE_COLOR } from '@/constants/color';

type Props = {
  text: string;
  selected?: boolean;
  count?: number;
  onClick?: () => void;
};

/** Entity type label. Clickable (filter toggle) when onClick is given, like the group toggles in kolt. */
const TypeChip = ({ text, selected = false, count, onClick }: Props) => {
  const color = TYPE_COLOR[text] ?? COLOR.SILVERGRAY;

  return (
    <Box
      component={onClick ? 'button' : 'span'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      sx={{
        font: 'inherit',
        fontSize: 12,
        height: onClick ? 28 : 22,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        px: 1,
        borderRadius: '6px',
        border: '1px solid',
        borderColor: selected ? COLOR.ACCENT : COLOR.BORDER,
        backgroundColor: selected ? COLOR.ACCENT_BG : 'transparent',
        color: COLOR.LIGHTGRAY,
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
        whiteSpace: 'nowrap',
        '&:hover': onClick
          ? {
              backgroundColor: selected ? COLOR.ACCENT_BG_HOVER : 'rgba(255, 255, 255, 0.06)',
              borderColor: selected ? COLOR.ACCENT_HOVER : COLOR.BORDER_HOVER,
            }
          : undefined,
      }}
    >
      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
      {text}
      {count !== undefined && (
        <Box component="span" sx={{ color: COLOR.BLUEGRAY }}>
          {count}
        </Box>
      )}
    </Box>
  );
};

export default TypeChip;
