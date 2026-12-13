import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { ZodError } from "zod";
import { FindingStore, type SearchParams } from "./store.js";
import { mcpHandler } from "./mcp.js";

const PORT = Number(process.env.PORT ?? 3000);
const DATA_FILE = resolve(process.env.DATA_FILE ?? "data/findings.json");
const WEB_DIST = resolve("web/dist");

const store = new FindingStore(DATA_FILE);
const report = await store.load();
console.log(`Loaded ${report.loaded} findings from ${DATA_FILE}`);
if (report.skipped.length) console.warn(`Skipped ${report.skipped.length} invalid records:`, report.skipped.slice(0, 10));
if (report.duplicates.length) console.warn(`Ignored ${report.duplicates.length} duplicate ids:`, report.duplicates.slice(0, 10));

const app = express();
app.use(express.json({ limit: "1mb" }));

// ---- REST API for the frontend ----
const list = (v: unknown) =>
  v === undefined ? undefined : (Array.isArray(v) ? v : [v]).flatMap((s) => String(s).split(",")).filter(Boolean);
const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : undefined);
const SORTABLE = new Set(["id", "caseId", "entity", "type", "sourceUrl", "observedAt", "notes"]);

app.get("/api/findings", (req, res) => {
  const sort = str(req.query.sort);
  const params: SearchParams = {
    q: str(req.query.q),
    type: list(req.query.type),
    caseId: list(req.query.caseId),
    from: str(req.query.from),
    to: str(req.query.to),
    sort: sort && SORTABLE.has(sort) ? (sort as SearchParams["sort"]) : undefined,
    order: req.query.order === "asc" ? "asc" : "desc",
    offset: Number(req.query.offset) || 0,
    limit: Number(req.query.limit) || 50,
  };
  res.json(store.search(params));
});

app.get("/api/findings/:id", (req, res) => {
  const f = store.get(req.params.id);
  if (!f) return void res.status(404).json({ error: "Not found" });
  res.json(f);
});

app.post("/api/findings", async (req, res) => {
  try {
    res.status(201).json(await store.add(req.body));
  } catch (err) {
    if (err instanceof ZodError) return void res.status(400).json({ error: "Validation failed", issues: err.issues });
    throw err;
  }
});

app.delete("/api/findings/:id", async (req, res) => {
  res.status((await store.remove(req.params.id)) ? 204 : 404).end();
});

app.get("/api/cases", (_req, res) => res.json({ cases: store.listCases() }));
app.get("/api/facets", (_req, res) => res.json(store.facets()));
app.get("/api/health", (_req, res) => res.json({ ok: true, findings: store.size }));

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
