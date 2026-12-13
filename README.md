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
| GET | `/api/findings` | `q`, `type` (csv), `caseId` (csv), `from`, `to`, `sort`, `order`, `offset`, `limit` |
| GET | `/api/findings/:id` | |
| POST | `/api/findings` | body: `caseId, entity, type, sourceUrl, observedAt, notes?` — id is generated, file is persisted |
| DELETE | `/api/findings/:id` | |
| GET | `/api/cases`, `/api/facets`, `/api/health` | |

## MCP (`POST /mcp`, Streamable HTTP, stateless)

- `search_findings` — `query`, `type[]`, `caseId[]`, `from`, `to`, `order`, `limit` (≤100, default 20), `offset`
- `get_finding` — `id`
- `list_cases` — counts, type breakdown, first/last observed per case

Test with the MCP Inspector: `npx @modelcontextprotocol/inspector` → transport "Streamable HTTP", URL `http://localhost:3000/mcp`.

Claude Code: `claude mcp add --transport http osint http://localhost:3000/mcp`

## Data handling

- Records are validated on load. Invalid records are skipped and duplicate ids are ignored (first one wins), with a summary logged at startup.
- `observedAt` values mix `Z` and `+03:00` offsets. They're kept as-is but sorted and filtered by real instant. The UI shows them in Europe/Tallinn time.
- Ids, case ids and types are normalised (trimmed, case-folded), so `f-10327` resolves.
- Writes are serialised and atomic (temp file + rename).
