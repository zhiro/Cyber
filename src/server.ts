import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { ZodError } from "zod";
import { FindingStore, type SearchParams, type SortKey } from "./store.js";
import { mcpHandler } from "./mcp.js";

const PORT = Number(process.env.PORT ?? 3000);
const DATA_FILE = resolve(process.env.DATA_FILE ?? "data/findings.json");
const WEB_DIST = resolve("web/dist");

const store = new FindingStore(DATA_FILE);
const report = await store.load();
console.log(`Loaded ${report.total} records from ${DATA_FILE} (_meta.count: ${report.metaCount})`);
console.log(`  ${report.unique} unique, ${report.duplicates} content duplicates, colliding ids: ${report.duplicateIds.join(", ") || "none"}`);
console.log(`  fixes applied:`, report.fixes);
console.log(`  issues flagged:`, report.issues);

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

// ---- REST API for the frontend ----
const list = (v: unknown) =>
  v === undefined ? undefined : (Array.isArray(v) ? v : [v]).flatMap((s) => String(s).split(",")).filter(Boolean);
const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : undefined);
const SORTABLE = new Set<SortKey>(["id", "caseId", "entity", "type", "sourceUrl", "observedAt", "notes"]);

app.get("/api/findings", (req, res) => {
  const sort = str(req.query.sort) as SortKey | undefined;
  const params: SearchParams = {
    q: str(req.query.q),
    type: list(req.query.type),
    caseId: list(req.query.caseId),
    issue: list(req.query.issue),
    from: str(req.query.from),
    to: str(req.query.to),
    includeDuplicates: req.query.includeDuplicates === "true",
    sort: sort && SORTABLE.has(sort) ? sort : undefined,
    order: req.query.order === "asc" ? "asc" : "desc",
    offset: Number(req.query.offset) || 0,
    limit: Number(req.query.limit) || 50,
  };
  res.json(store.search(params));
});

// ids are not unique in the source data, so this returns every match
app.get("/api/findings/:id", (req, res) => {
  const matches = store.get(req.params.id);
  if (!matches.length) return void res.status(404).json({ error: "Not found" });
  res.json({ matches });
});

app.post("/api/findings", async (req, res) => {
  try {
    res.status(201).json(await store.add(req.body));
  } catch (err) {
    if (err instanceof ZodError) return void res.status(400).json({ error: "Validation failed", issues: err.issues });
    throw err;
  }
});

app.get("/api/cases", (_req, res) => res.json(store.listCases()));
app.get("/api/facets", (req, res) => res.json(store.facets(req.query.includeDuplicates === "true")));
app.get("/api/health", (_req, res) => res.json({ ok: true, records: store.size }));

// ---- MCP (Streamable HTTP) ----
app.all("/mcp", mcpHandler(store));

// ---- Built frontend (production) ----
if (existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^\/(?!api|mcp).*/, (_req, res) => res.sendFile(resolve(WEB_DIST, "index.html")));
}

app.listen(PORT, () => {
  console.log(`API  http://localhost:${PORT}/api/findings`);
  console.log(`MCP  http://localhost:${PORT}/mcp`);
});
