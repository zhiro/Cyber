import type { ReactNode } from "react";

// Fold one character the same way the server folds text for search (case + diacritics).
const foldChar = (c: string) => c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Highlights search terms inside `text`, diacritic-insensitively ("ookull" highlights "Öökull").
 * Builds React nodes, never HTML, so markup inside the data (<mark>, <script>…) stays inert text.
 */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length || !text) return <>{text}</>;

  const chars = [...text];
  const folded = chars.map(foldChar);
  if (folded.some((f) => f.length !== 1)) return <>{text}</>; // keep a 1:1 index map or give up
  const hay = folded.join("");

  const marked = new Array(chars.length).fill(false);
  for (const t of terms) {
    if (!t) continue;
    for (let i = hay.indexOf(t); i !== -1; i = hay.indexOf(t, i + 1)) {
      for (let j = i; j < i + t.length; j++) marked[j] = true;
    }
  }

  const out: ReactNode[] = [];
  let i = 0;
  while (i < chars.length) {
    const on = marked[i];
    let j = i;
    while (j < chars.length && marked[j] === on) j++;
    const chunk = chars.slice(i, j).join("");
    out.push(on ? <mark key={i}>{chunk}</mark> : chunk);
    i = j;
  }
  return <>{out}</>;
}

export const searchTerms = (q: string) =>
  q.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/\s+/).filter(Boolean);
