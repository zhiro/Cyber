import type { Request, Response } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import type { FindingStore } from "./store.js";

const json = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  structuredContent: data as Record<string, unknown>,
});

function buildServer(store: FindingStore): McpServer {
  const server = new McpServer({ name: "osint-findings", version: "1.0.0" });

  server.registerTool(
    "search_findings",
    {
      title: "Search findings",
      description:
        "Search OSINT findings. Free-text `query` matches id, case, entity, type, source URL and notes (all terms must match, case-insensitive). " +
        "Filters combine with AND. Results are sorted by observedAt, newest first unless `order` is 'asc'.",
      inputSchema: {
        query: z.string().optional().describe("Free-text search, e.g. 'phishing 0xc008'"),
        type: z.array(z.string()).optional().describe("Entity types, e.g. ['ip','wallet','handle']"),
        caseId: z.array(z.string()).optional().describe("Case ids, e.g. ['C-104']"),
        from: z.string().optional().describe("Observed at or after (ISO date or datetime)"),
        to: z.string().optional().describe("Observed at or before (ISO date or datetime; date-only includes the whole day)"),
        order: z.enum(["asc", "desc"]).optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Max results, default 20"),
        offset: z.number().int().min(0).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ query, limit, ...rest }) => json(store.search({ q: query, limit: limit ?? 20, ...rest })),
  );

  server.registerTool(
    "get_finding",
    {
      title: "Get finding",
      description: "Get a single finding by its id, e.g. 'F-10327'.",
      inputSchema: { id: z.string().describe("Finding id, e.g. 'F-10327'") },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const f = store.get(id);
      if (!f) return { isError: true, content: [{ type: "text", text: `Finding ${id} not found` }] };
      return json(f);
    },
  );

  server.registerTool(
    "list_cases",
    {
      title: "List cases",
      description: "List all cases with finding counts, a breakdown by entity type and the first/last observation time.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => json({ cases: store.listCases() }),
  );

  return server;
}

// Stateless Streamable HTTP: a fresh server + transport per POST, no session ids.
// Fine here because every tool is a pure read over the in-memory store.
export function mcpHandler(store: FindingStore) {
  return async (req: Request, res: Response) => {
    if (req.method !== "POST") {
      res.status(405).set("Allow", "POST").json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed (stateless server: use POST)" },
        id: null,
      });
      return;
    }
    const server = buildServer(store);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error("MCP error", err);
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
      }
    }
  };
}
