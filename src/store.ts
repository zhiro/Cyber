import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";

export const findingSchema = z.object({
  id: z.string().regex(/^F-\d+$/),
  caseId: z.string().regex(/^C-\d+$/),
  entity: z.string().min(1),
  type: z.string().min(1),
  sourceUrl: z.string().url(),
  observedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "invalid timestamp"),
  notes: z.string().default(""),
});

export type Finding = z.infer<typeof findingSchema>;

export const newFindingSchema = findingSchema.omit({ id: true });
export type NewFinding = z.infer<typeof newFindingSchema>;

export interface SearchParams {
  q?: string;
  type?: string[];
  caseId?: string[];
  from?: string; // ISO date/time, inclusive
  to?: string; // ISO date/time, inclusive
  sort?: keyof Finding;
  order?: "asc" | "desc";
  offset?: number;
  limit?: number;
}

export interface SearchResult {
  total: number;
  offset: number;
  limit: number;
  items: Finding[];
}

export interface CaseSummary {
  caseId: string;
  findingCount: number;
  types: Record<string, number>;
  firstObservedAt: string;
  lastObservedAt: string;
}

interface Indexed {
  f: Finding;
  ts: number; // observedAt normalised to epoch ms (timestamps mix Z and +03:00)
  haystack: string; // lowercased text for free-text search
}

export interface LoadReport {
  loaded: number;
  skipped: { index: number; reason: string }[];
  duplicates: string[];
}

export class FindingStore {
  private rows: Indexed[] = [];
  private byId = new Map<string, Indexed>();
  private meta: Record<string, unknown> = {};
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly path: string) {}

  async load(): Promise<LoadReport> {
    const raw = JSON.parse(await readFile(this.path, "utf8"));
    const list: unknown[] = Array.isArray(raw) ? raw : raw?.findings ?? [];
    this.meta = Array.isArray(raw) ? {} : raw?._meta ?? {};
    const report: LoadReport = { loaded: 0, skipped: [], duplicates: [] };
    this.rows = [];
    this.byId.clear();

    list.forEach((item, index) => {
      const parsed = findingSchema.safeParse(normalise(item));
      if (!parsed.success) {
        report.skipped.push({ index, reason: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
        return;
      }
      if (this.byId.has(parsed.data.id)) {
        report.duplicates.push(parsed.data.id); // keep first occurrence
        return;
      }
      this.insert(parsed.data);
      report.loaded++;
    });
    return report;
  }

  get size() {
    return this.rows.length;
  }

  get(id: string): Finding | undefined {
    return this.byId.get(id.trim().toUpperCase())?.f;
  }

  search(p: SearchParams = {}): SearchResult {
    const terms = (p.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const types = p.type?.length ? new Set(p.type.map((t) => t.toLowerCase())) : null;
    const cases = p.caseId?.length ? new Set(p.caseId.map((c) => c.toUpperCase())) : null;
    const from = p.from ? parseBound(p.from, "start") : null;
    const to = p.to ? parseBound(p.to, "end") : null;

    let hits = this.rows.filter(
      (r) =>
        (!types || types.has(r.f.type.toLowerCase())) &&
        (!cases || cases.has(r.f.caseId)) &&
        (from === null || r.ts >= from) &&
        (to === null || r.ts <= to) &&
        terms.every((t) => r.haystack.includes(t)),
    );

    const sort = p.sort ?? "observedAt";
    const dir = p.order === "asc" ? 1 : -1;
    hits = hits.sort((a, b) => {
      if (sort === "observedAt") return (a.ts - b.ts) * dir;
      return a.f[sort].localeCompare(b.f[sort], undefined, { numeric: true }) * dir;
    });

    const offset = Math.max(0, p.offset ?? 0);
    const limit = Math.min(500, Math.max(1, p.limit ?? 50));
    return { total: hits.length, offset, limit, items: hits.slice(offset, offset + limit).map((r) => r.f) };
  }

  listCases(): CaseSummary[] {
    const map = new Map<string, { count: number; types: Record<string, number>; min: Indexed; max: Indexed }>();
    for (const r of this.rows) {
      const c = map.get(r.f.caseId);
      if (!c) {
        map.set(r.f.caseId, { count: 1, types: { [r.f.type]: 1 }, min: r, max: r });
        continue;
      }
      c.count++;
      c.types[r.f.type] = (c.types[r.f.type] ?? 0) + 1;
      if (r.ts < c.min.ts) c.min = r;
      if (r.ts > c.max.ts) c.max = r;
    }
    return [...map.entries()]
      .map(([caseId, c]) => ({
        caseId,
        findingCount: c.count,
        types: c.types,
        firstObservedAt: c.min.f.observedAt,
        lastObservedAt: c.max.f.observedAt,
      }))
      .sort((a, b) => a.caseId.localeCompare(b.caseId, undefined, { numeric: true }));
  }

  facets() {
    const types = new Map<string, number>();
    for (const r of this.rows) types.set(r.f.type, (types.get(r.f.type) ?? 0) + 1);
    return {
      types: [...types.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count })),
      cases: this.listCases().map((c) => ({ value: c.caseId, count: c.findingCount })),
    };
  }

  async add(input: NewFinding): Promise<Finding> {
    const data = newFindingSchema.parse(normalise(input));
    const finding: Finding = { id: this.nextId(), ...data };
    this.insert(finding);
    await this.persist();
    return finding;
  }

  async remove(id: string): Promise<boolean> {
    const row = this.byId.get(id.trim().toUpperCase());
    if (!row) return false;
    this.byId.delete(row.f.id);
    this.rows = this.rows.filter((r) => r !== row);
    await this.persist();
    return true;
  }

  private insert(f: Finding) {
    const row: Indexed = {
      f,
      ts: Date.parse(f.observedAt),
      haystack: [f.id, f.caseId, f.entity, f.type, f.sourceUrl, f.notes].join(" ").toLowerCase(),
    };
    this.rows.push(row);
    this.byId.set(f.id, row);
  }

  private nextId(): string {
    let max = 0;
    for (const id of this.byId.keys()) max = Math.max(max, Number(id.slice(2)));
    return `F-${max + 1}`;
  }

  // Serialise writes and write atomically (tmp file + rename) so a crash never leaves half a JSON file.
  private persist(): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      const body = {
        _meta: { ...this.meta, count: this.rows.length },
        findings: this.rows.map((r) => r.f),
      };
      await mkdir(dirname(this.path), { recursive: true });
      const tmp = `${this.path}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(body, null, 2) + "\n", "utf8");
      await rename(tmp, this.path);
    });
    return this.writeChain;
  }
}

function normalise(item: unknown): unknown {
  if (!item || typeof item !== "object") return item;
  const o = { ...(item as Record<string, unknown>) };
  for (const k of ["id", "caseId", "entity", "type", "sourceUrl", "observedAt", "notes"]) {
    if (typeof o[k] === "string") o[k] = (o[k] as string).trim();
  }
  if (typeof o.id === "string") o.id = o.id.toUpperCase();
  if (typeof o.caseId === "string") o.caseId = o.caseId.toUpperCase();
  if (typeof o.type === "string") o.type = o.type.toLowerCase();
  return o;
}

// "2026-09-10" as a `to` bound should include the whole day, so date-only values expand to start/end of day (UTC).
function parseBound(s: string, edge: "start" | "end"): number | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += edge === "start" ? "T00:00:00.000Z" : "T23:59:59.999Z";
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}
