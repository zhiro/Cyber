import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { contentKey, fold, normalizeRecord, type Finding, type Issue } from "./normalize.js";

export type { Finding, Issue } from "./normalize.js";

// Strict schema for NEW findings coming through the API: the store tolerates messy
// legacy data, but we don't accept new mess.
export const newFindingSchema = z.object({
  caseId: z.string().trim().toUpperCase().pipe(z.string().regex(/^C-\d+$/, "expected C-<number>")),
  entity: z.string().trim().min(1),
  type: z.string().trim().toLowerCase().pipe(z.enum(["ip", "domain", "email", "handle", "wallet", "alias"])),
  sourceUrl: z.string().trim().url().refine((u) => /^https?:\/\//i.test(u), "must be http(s)"),
  observedAt: z.string().datetime({ offset: true }),
  notes: z.string().default(""),
});
export type NewFinding = z.input<typeof newFindingSchema>;

export type SortKey = "id" | "caseId" | "entity" | "type" | "sourceUrl" | "observedAt" | "notes";

export interface SearchParams {
  q?: string;
  type?: string[];
  caseId?: string[];
  issue?: string[]; // match any of these issues; "any" = has at least one issue
  from?: string;
  to?: string;
  includeDuplicates?: boolean;
  sort?: SortKey;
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
  firstObservedAt: string | null;
  lastObservedAt: string | null;
  findingsWithIssues: number;
}

export interface LoadReport {
  total: number;
  unique: number;
  duplicates: number;
  duplicateIds: string[];
  metaCount: unknown;
  issues: Record<string, number>;
  fixes: Record<string, number>;
}

interface Row {
  f: Finding;
  ts: number | null;
  haystack: string;
}

export class FindingStore {
  private rows: Row[] = [];
  private byKey = new Map<string, Row>();
  private byId = new Map<string, Row[]>();
  private raws: unknown[] = [];
  private meta: Record<string, unknown> = {};
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly path: string) {}

  async load(): Promise<LoadReport> {
    const json = JSON.parse(await readFile(this.path, "utf8"));
    this.raws = Array.isArray(json) ? json : Array.isArray(json?.findings) ? json.findings : [];
    this.meta = Array.isArray(json) ? {} : (json?._meta ?? {});
    this.rebuild();

    const count = (pick: (f: Finding) => string[]) => {
      const m: Record<string, number> = {};
      for (const r of this.rows) for (const k of pick(r.f)) m[k] = (m[k] ?? 0) + 1;
      return m;
    };
    return {
      total: this.rows.length,
      unique: this.rows.filter((r) => !r.f.duplicateOf).length,
      duplicates: this.rows.filter((r) => r.f.duplicateOf).length,
      duplicateIds: [...this.byId].filter(([, rs]) => rs.length > 1).map(([id]) => id),
      metaCount: this.meta.count,
      issues: count((f) => f.issues),
      fixes: count((f) => f.fixes),
    };
  }

  private rebuild() {
    this.rows = [];
    this.byKey.clear();
    this.byId.clear();
    // Pass 1: for each content key, the canonical record is the one with the lowest numeric id
    // (re-ingested copies got higher ids), falling back to file order.
    const numId = (raw: unknown) => {
      const n = Number(normalizeRecord(raw).id.replace(/^F-/, ""));
      return Number.isFinite(n) ? n : Infinity;
    };
    const canonicalIndex = new Map<string, number>();
    this.raws.forEach((raw, i) => {
      const ck = contentKey(normalizeRecord(raw));
      const prev = canonicalIndex.get(ck);
      if (prev === undefined || numId(raw) < numId(this.raws[prev])) canonicalIndex.set(ck, i);
    });
    const keyOfIndex = new Map<number, string>();

    // Pass 2: build rows and assign unique keys (ids collide in the source data).
    const contentKeys: string[] = [];
    this.raws.forEach((raw, i) => {
      const n = normalizeRecord(raw);
      const sameId = this.byId.get(n.id) ?? [];
      const key = sameId.length ? `${n.id}#${sameId.length + 1}` : n.id;
      const f: Finding = { ...n, key, duplicateOf: null };
      if (sameId.length) {
        f.issues.push("duplicate-id");
        for (const other of sameId) if (!other.f.issues.includes("duplicate-id")) other.f.issues.push("duplicate-id");
      }
      const row: Row = {
        f,
        ts: f.observedAt ? Date.parse(f.observedAt) : null,
        haystack: fold([f.id, ...f.caseIds, f.entity, f.type, f.sourceRaw, f.notes].join(" ")),
      };
      this.rows.push(row);
      this.byKey.set(key, row);
      this.byId.set(n.id, [...sameId, row]);
      keyOfIndex.set(i, key);
      contentKeys.push(contentKey(f));
    });

    // Pass 3: mark content duplicates against their canonical record.
    this.rows.forEach((row, i) => {
      const canon = canonicalIndex.get(contentKeys[i])!;
      if (canon !== i) {
        row.f.duplicateOf = keyOfIndex.get(canon)!;
        row.f.issues.push("duplicate");
      }
    });
  }

  get size() {
    return this.rows.length;
  }

  /** All records with this id (ids are not unique in the source data), or the one record with this key. */
  get(idOrKey: string): Finding[] {
    const k = idOrKey.trim().toUpperCase();
    const byKey = this.byKey.get(k);
    if (byKey && k.includes("#")) return [byKey.f];
    return (this.byId.get(k) ?? []).map((r) => r.f);
  }

  search(p: SearchParams = {}): SearchResult {
    const terms = fold(p.q ?? "").split(/\s+/).filter(Boolean);
    const types = p.type?.length ? new Set(p.type.map((t) => t.trim().toLowerCase())) : null;
    const cases = p.caseId?.length ? new Set(p.caseId.map((c) => c.trim().toUpperCase())) : null;
    const issues = p.issue?.length ? new Set(p.issue) : null;
    const from = p.from ? parseBound(p.from, "start") : null;
    const to = p.to ? parseBound(p.to, "end") : null;

    const hits = this.rows.filter(
      (r) =>
        (p.includeDuplicates || !r.f.duplicateOf) &&
        (!types || types.has(r.f.type)) &&
        (!cases || r.f.caseIds.some((c) => cases.has(c)) || (cases.has("NONE") && r.f.caseIds.length === 0)) &&
        (!issues || (issues.has("any") ? r.f.issues.length > 0 : r.f.issues.some((i) => issues.has(i)))) &&
        (from === null || (r.ts !== null && r.ts >= from)) &&
        (to === null || (r.ts !== null && r.ts <= to)) &&
        terms.every((t) => r.haystack.includes(t)),
    );

    const sort = p.sort ?? "observedAt";
    const dir = p.order === "asc" ? 1 : -1;
    hits.sort((a, b) => {
      if (sort === "observedAt") {
        if (a.ts === null || b.ts === null) return a.ts === b.ts ? 0 : a.ts === null ? 1 : -1; // nulls last
        return (a.ts - b.ts) * dir;
      }
      const av = sort === "sourceUrl" ? a.f.sourceRaw : String(a.f[sort] ?? "");
      const bv = sort === "sourceUrl" ? b.f.sourceRaw : String(b.f[sort] ?? "");
      return av.localeCompare(bv, "et", { numeric: true, sensitivity: "base" }) * dir;
    });

    const offset = Math.max(0, Math.floor(p.offset ?? 0));
    const limit = Math.min(500, Math.max(1, Math.floor(p.limit ?? 50)));
    return { total: hits.length, offset, limit, items: hits.slice(offset, offset + limit).map((r) => r.f) };
  }

  listCases(): { cases: CaseSummary[]; unassigned: number } {
    const map = new Map<string, CaseSummary & { minTs: number; maxTs: number }>();
    let unassigned = 0;
    for (const r of this.rows) {
      if (r.f.duplicateOf) continue;
      if (!r.f.caseIds.length) unassigned++;
      for (const caseId of r.f.caseIds) {
        let c = map.get(caseId);
        if (!c) {
          c = { caseId, findingCount: 0, types: {}, firstObservedAt: null, lastObservedAt: null, findingsWithIssues: 0, minTs: Infinity, maxTs: -Infinity };
          map.set(caseId, c);
        }
        c.findingCount++;
        c.types[r.f.type] = (c.types[r.f.type] ?? 0) + 1;
        if (r.f.issues.length) c.findingsWithIssues++;
        if (r.ts !== null && r.ts < c.minTs) (c.minTs = r.ts), (c.firstObservedAt = r.f.observedAt);
        if (r.ts !== null && r.ts > c.maxTs) (c.maxTs = r.ts), (c.lastObservedAt = r.f.observedAt);
      }
    }
    const cases = [...map.values()]
      .map(({ minTs, maxTs, ...c }) => c)
      .sort((a, b) => a.caseId.localeCompare(b.caseId, undefined, { numeric: true }));
    return { cases, unassigned };
  }

  facets(includeDuplicates = false) {
    const tally = (pick: (f: Finding) => string[]) => {
      const m = new Map<string, number>();
      for (const r of this.rows) {
        if (!includeDuplicates && r.f.duplicateOf) continue;
        for (const v of pick(r.f)) m.set(v, (m.get(v) ?? 0) + 1);
      }
      return [...m].map(([value, count]) => ({ value, count }));
    };
    const byCount = (a: { count: number }, b: { count: number }) => b.count - a.count;
    return {
      types: tally((f) => [f.type]).sort(byCount),
      cases: tally((f) => (f.caseIds.length ? f.caseIds : ["NONE"])).sort((a, b) =>
        a.value.localeCompare(b.value, undefined, { numeric: true }),
      ),
      issues: tally((f) => f.issues.filter((i) => i !== "duplicate")).sort(byCount),
      duplicates: this.rows.filter((r) => r.f.duplicateOf).length,
    };
  }

  async add(input: NewFinding): Promise<Finding> {
    const data = newFindingSchema.parse(input);
    const raw = { id: this.nextId(), ...data };
    this.raws.push(raw);
    this.rebuild();
    await this.persist();
    return this.byKey.get(raw.id)!.f;
  }

  private nextId(): string {
    let max = 0;
    for (const id of this.byId.keys()) {
      const n = Number(id.replace(/^F-/, ""));
      if (Number.isFinite(n)) max = Math.max(max, n);
    }
    return `F-${max + 1}`;
  }

  // Persist the ORIGINAL records (plus new ones) so normalisation stays reversible and re-runnable.
  // Writes are serialised and atomic (tmp file + rename).
  private persist(): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      const body = { _meta: { ...this.meta, count: this.raws.length }, findings: this.raws };
      await mkdir(dirname(this.path), { recursive: true });
      const tmp = `${this.path}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(body, null, 2) + "\n", "utf8");
      await rename(tmp, this.path);
    });
    return this.writeChain;
  }
}

// Date-only bounds cover the whole day (UTC); the UI sends exact instants for local days.
function parseBound(s: string, edge: "start" | "end"): number | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += edge === "start" ? "T00:00:00.000Z" : "T23:59:59.999Z";
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

export const ALL_ISSUES: Issue[] = [
  "duplicate-id",
  "duplicate",
  "missing-case",
  "multiple-cases",
  "type-mismatch",
  "unknown-type",
  "missing-source",
  "unsafe-url",
  "invalid-url",
  "invalid-timestamp",
  "html-in-notes",
  "suspected-prompt-injection",
];
