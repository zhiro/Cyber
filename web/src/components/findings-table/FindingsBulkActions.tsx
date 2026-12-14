import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { ContentCopy, Download, Clear } from '@mui/icons-material';
import { COLOR } from '@/constants/color';
import { Finding } from '@/types/types';

type Props = {
  selected: Finding[];
  clearSelected: () => void;
};

const btnSx = { height: 30, border: `1px solid ${COLOR.BORDER}`, borderRadius: 0, color: COLOR.LIGHTGRAY, px: 1.5, fontSize: 13 };

/** Actions on the selected findings: copy entities for pivoting in other tools, or export as JSON. */
const FindingsBulkActions = ({ selected, clearSelected }: Props) => {
  const [copied, setCopied] = useState(false);

  const copyEntities = async () => {
    await navigator.clipboard.writeText([...new Set(selected.map((f) => f.entity))].join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const exportJson = () => {
    const body = JSON.stringify(selected.map(({ raw, ...f }) => f), null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `findings-${selected.length}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ display: 'flex', gap: 1 }}>
      <Button size="small" startIcon={<ContentCopy fontSize="small" />} onClick={copyEntities} sx={btnSx}>
        {copied ? 'Copied' : 'Copy entities'}
      </Button>
      <Button size="small" startIcon={<Download fontSize="small" />} onClick={exportJson} sx={btnSx}>
        Export JSON
      </Button>
      <Button size="small" startIcon={<Clear fontSize="small" />} onClick={clearSelected} sx={{ ...btnSx, color: COLOR.BLUEGRAY }}>
        Clear selection
      </Button>
    </Box>
  );
};

export default FindingsBulkActions;
