// End-to-end check of the /mcp endpoint with the official MCP client.
// Usage: npm run mcp:smoke [-- http://localhost:3000/mcp]
// Runs once pinned to spec 2026-07-28 (fails if the server can't speak it) and once as a 2025-era client.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const url = new URL(process.argv[2] ?? "http://localhost:3000/mcp");

async function run(label: string, mode: "legacy" | { pin: string }) {
  const client = new Client({ name: "cyber-smoke", version: "1.0.0" });
  client.setVersionNegotiation({ mode });
  await client.connect(new StreamableHTTPClientTransport(url));

  console.log(`\n== ${label}: protocol ${client.getNegotiatedProtocolVersion()} (${client.getProtocolEra()} era)`);
  console.log("server:", client.getServerVersion());
  const discover = client.getDiscoverResult();
  if (discover) console.log("server/discover supportedVersions:", discover.supportedVersions);

  const tools = await client.listTools();
  console.log("tools:", tools.tools.map((t) => t.name).join(", "));

  const search = await client.callTool({ name: "search_findings", arguments: { query: "õngitsus", type: ["alias"], limit: 2 } });
  const s = search.structuredContent as { total: number; items: { key: string; entity: string }[] };
  console.log(`search_findings 'õngitsus' alias → ${s.total} hits, e.g.`, s.items.map((i) => `${i.key} ${i.entity}`));

  const get = await client.callTool({ name: "get_finding", arguments: { id: "F-10401" } });
  const g = get.structuredContent as { warning?: string; matches: { key: string }[] };
  console.log("get_finding F-10401 →", g.warning, g.matches.map((m) => m.key));

  const missing = await client.callTool({ name: "get_finding", arguments: { id: "F-0" } });
  console.log("get_finding F-0 → isError:", missing.isError);

  const cases = await client.callTool({ name: "list_cases", arguments: {} });
  const c = cases.structuredContent as { cases: unknown[]; unassigned: number };
  console.log(`list_cases → ${c.cases.length} cases, ${c.unassigned} unassigned`);

  await client.close();
}

await run("2026-07-28 client", { pin: "2026-07-28" });
await run("2025-era client", "legacy");
console.log("\nOK");
