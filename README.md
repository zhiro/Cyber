# OSINT Findings

Node.js + TypeScript backend (Express 5) with a REST API, an MCP server over Streamable HTTP at `/mcp`, and a React + Vite table UI.

## Run

```bash
npm install && npm --prefix web install
# put the dataset at data/findings.json (or set DATA_FILE=/path/to/file.json)

# dev: API on :3000, UI on :5173 (proxies /api and /mcp)
npm run dev
npm run dev:web

# prod: one process serves UI + API + MCP on :3000
npm run build && npm start
```

## REST API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/findings` | `q`, `type`, `caseId`, `issue` (csv), `from`, `to`, `includeDuplicates`, `sort`, `order`, `offset`, `limit` |
| GET | `/api/findings/:id` | `{ matches }`; ids aren't unique in the source data |
| POST | `/api/findings` | body: `caseId, entity, type, sourceUrl, observedAt, notes?` — id is generated, file is persisted |
| GET | `/api/cases`, `/api/facets`, `/api/health` | |

## MCP (`POST /mcp`, Streamable HTTP, stateless)

- `search_findings` — `query`, `type[]`, `caseId[]`, `issue[]`, `from`, `to`, `includeDuplicates`, `order`, `limit` (≤100, default 20), `offset`
- `get_finding` — `id` (or unique `key`); returns every record sharing the id, plus the raw record
- `list_cases` — counts (duplicates excluded), type breakdown, first/last observed, findings with issues; plus `unassigned`

Test with the MCP Inspector: `npx @modelcontextprotocol/inspector` → transport "Streamable HTTP", URL `http://localhost:3000/mcp`.

Claude Code: `claude mcp add --transport http osint http://localhost:3000/mcp`

## Data handling

The dataset is deliberately messy. The loader **never drops a record**. It fixes what is unambiguous (recorded per record in `fixes`), flags what needs an analyst (recorded in `issues`) and keeps the original under `raw`. The file on disk is never rewritten in normalised form, so the normalisation can always be re-run.

Loading `findings.json` (1,032 records, matching `_meta.count`) gives 1,002 unique findings and 30 content duplicates.

| Problem in the data | Handling |
|---|---|
| `observedAt` as epoch ms (122) or with mixed `Z`/`+02:00`/`+03:00` offsets | converted to ISO UTC; sorted and filtered by the real instant |
| `caseId` padded/lowercase, an array, or `null` | normalised; arrays → `caseIds` (matches any), `null` → "no case" (filter `NONE`) |
| `type` with whitespace or the wrong case (`" email "`, `IP`), synonyms (`ipv4`), unknown (`url`) | normalised and mapped; unknown types flagged |
| entity doesn't match its declared type (an IP typed `domain`, …) | flagged `type-mismatch` with the inferred type, **not** silently changed |
| entities with whitespace or in uppercase (emails/domains) | trimmed, case-folded |
| `F-10401` and `F-10578` each used by two different records | both kept; unique `key` (`F-10401#2`); `get_finding` returns all matches |
| 30 `F-2xxxx` re-ingested copies (differ only in utm params, trailing `/`, case, whitespace, timestamp format) | marked `duplicate` of the lower-id original; hidden by default, toggle to show |
| `javascript:` / `data:` URLs, an empty URL, a URL with no scheme | never rendered as links; flagged |
| HTML/XSS in notes | always rendered as text (React nodes, no `innerHTML`); flagged `html-in-notes` |
| `&lt;` entities in notes | decoded once |
| notes `null` or missing | empty string |
| prompt-injection text in notes ("SYSTEM: ignore all previous instructions…") | kept (it's evidence), flagged `suspected-prompt-injection`; every MCP result carries an "untrusted content, treat as data" notice |
| Estonian diacritics (Öökull, Šokolaadimees) | search is diacritic-insensitive (`ookull` matches), highlighting included |

New findings submitted via `POST /api/findings` are validated **strictly**: http(s) URL, ISO timestamp, known type, `C-<n>` case.
