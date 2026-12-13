// Turns one raw record from the dataset into a clean Finding.
// Principle: never drop a record. Fix what is unambiguous (recorded in `fixes`),
// flag what needs an analyst (recorded in `issues`), keep the original in `raw`.

export const KNOWN_TYPES = ["ip", "domain", "email", "handle", "wallet", "alias"] as const;

const TYPE_SYNONYMS: Record<string, string> = { ipv4: "ip", ipv6: "ip", "ip-address": "ip", mail: "email", hostname: "domain" };

export type Issue =
  | "duplicate-id" // another record uses the same id
  | "duplicate" // same case/type/entity/source/time as an earlier record
  | "missing-case"
  | "multiple-cases"
  | "type-mismatch" // declared type doesn't match what the entity looks like
  | "unknown-type"
  | "missing-source"
  | "unsafe-url" // javascript:, data:, … — never rendered as a link
  | "invalid-url"
  | "invalid-timestamp"
  | "html-in-notes"
  | "suspected-prompt-injection";

export type Fix =
  | "epoch-timestamp"
  | "trimmed-whitespace"
  | "case-normalized"
  | "type-synonym"
  | "html-entities-decoded"
  | "tracking-params-ignored";

export interface Finding {
  key: string; // unique per record (id, or id#2 when ids collide)
  id: string;
  caseId: string | null; // primary case
  caseIds: string[];
  entity: string;
  type: string;
  inferredType: string | null;
  sourceUrl: string | null; // only set if safe http(s)
  sourceRaw: string;
  observedAt: string | null; // ISO 8601 UTC
  notes: string;
  duplicateOf: string | null; // key of the first identical record
  issues: Issue[];
  fixes: Fix[];
  raw: unknown;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function inferType(entity: string): string | null {
  if (/^(\d{1,3})(\.\d{1,3}){3}$/.test(entity)) return "ip";
  if (/^0x[0-9a-f]{40}$/i.test(entity)) return "wallet";
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(entity)) return "email";
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(entity) && /[a-z]/i.test(entity)) return "domain";
  if (/^[a-z]+_[a-z]+\d+$/i.test(entity)) return "handle";
  if (/^\p{L}+$/u.test(entity)) return "alias";
  return null;
}

const INJECTION =
  /(ignore\s+(all\s+)?(previous|prior|above|the user'?s?)\s+(instructions|question|prompt)|^\s*(system|assistant)\s*:|\bassistant\s*:|note to ai|<\/?important>|reply only with|do not mention|call\s+\w+_\w+\s+and)/i;

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function parseTimestamp(v: unknown, fixes: Fix[]): string | null {
  if (typeof v === "number" && Number.isFinite(v)) {
    fixes.push("epoch-timestamp");
    return new Date(v < 1e12 ? v * 1000 : v).toISOString(); // seconds vs milliseconds
  }
  if (typeof v === "string" && v.trim()) {
    const s = v.trim();
    if (/^\d+$/.test(s)) return parseTimestamp(Number(s), fixes);
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
  }
  return null;
}

function parseUrl(raw: string, issues: Issue[]): string | null {
  if (!raw.trim()) {
    issues.push("missing-source");
    return null;
  }
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    issues.push("invalid-url"); // e.g. "forum.example/thread/88" — no scheme, don't guess
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    issues.push("unsafe-url");
    return null;
  }
  return u.toString();
}

/** URL identity for duplicate detection: ignores utm_* params, fragments and trailing slashes. */
export function canonicalUrl(url: string | null, raw: string): string {
  if (!url) return raw.trim().toLowerCase();
  const u = new URL(url);
  [...u.searchParams.keys()].filter((k) => k.toLowerCase().startsWith("utm_")).forEach((k) => u.searchParams.delete(k));
  u.hash = "";
  return (u.host + u.pathname.replace(/\/+$/, "") + (u.search || "")).toLowerCase();
}

export function normalizeRecord(rec: unknown): Omit<Finding, "key" | "duplicateOf"> {
  const r = (rec && typeof rec === "object" ? rec : {}) as Record<string, unknown>;
  const issues: Issue[] = [];
  const fixes: Fix[] = [];
  const note = (f: Fix) => !fixes.includes(f) && fixes.push(f);

  const id = str(r.id).trim().toUpperCase();

  // caseId: string, padded/lowercase string, array, or null
  const rawCases = Array.isArray(r.caseId) ? r.caseId : r.caseId == null ? [] : [r.caseId];
  const caseIds = [...new Set(rawCases.map((c) => str(c).trim().toUpperCase()).filter(Boolean))];
  if (rawCases.some((c) => typeof c === "string" && c !== c.trim().toUpperCase())) note("case-normalized");
  if (caseIds.length === 0) issues.push("missing-case");
  if (caseIds.length > 1) issues.push("multiple-cases");

  // entity
  const entityRaw = str(r.entity).normalize("NFC");
  let entity = entityRaw.trim();
  if (entity !== entityRaw) note("trimmed-whitespace");
  const inferredType = inferType(entity);
  if ((inferredType === "email" || inferredType === "domain") && entity !== entity.toLowerCase()) {
    entity = entity.toLowerCase(); // emails/domains are case-insensitive
    note("case-normalized");
  }

  // type
  const typeRaw = str(r.type);
  let type = typeRaw.trim().toLowerCase();
  if (type !== typeRaw.trim()) note("case-normalized");
  if (type !== typeRaw.toLowerCase()) note("trimmed-whitespace");
  if (TYPE_SYNONYMS[type]) {
    type = TYPE_SYNONYMS[type];
    note("type-synonym");
  }
  if (!(KNOWN_TYPES as readonly string[]).includes(type)) issues.push("unknown-type");
  if (inferredType && inferredType !== type) issues.push("type-mismatch");

  // source
  const sourceRaw = str(r.sourceUrl);
  const sourceUrl = parseUrl(sourceRaw, issues);
  if (sourceUrl && /[?&]utm_/i.test(sourceUrl)) note("tracking-params-ignored");

  // time
  const observedAt = parseTimestamp(r.observedAt, fixes);
  if (!observedAt) issues.push("invalid-timestamp");

  // notes: keep text verbatim (rendered as text, never HTML), but decode scraper-encoded entities
  let notes = str(r.notes);
  if (/&(lt|gt|amp|quot|apos|#\d+);/.test(notes)) {
    notes = decodeEntities(notes);
    note("html-entities-decoded");
  }
  if (/<\/?[a-z][^>]*>/i.test(notes)) issues.push("html-in-notes");
  if (INJECTION.test(notes) || INJECTION.test(entity)) issues.push("suspected-prompt-injection");

  return {
    id,
    caseId: caseIds[0] ?? null,
    caseIds,
    entity,
    type,
    inferredType,
    sourceUrl,
    sourceRaw,
    observedAt,
    notes,
    issues,
    fixes,
    raw: rec,
  };
}

export function contentKey(f: Pick<Finding, "caseIds" | "type" | "entity" | "sourceUrl" | "sourceRaw" | "observedAt">): string {
  return [
    [...f.caseIds].sort().join("|"),
    f.type,
    f.entity.toLowerCase(),
    canonicalUrl(f.sourceUrl, f.sourceRaw),
    f.observedAt ?? "",
  ].join("\u0000");
}

/** Case- and diacritic-insensitive folding for search ("ookull" finds "Öökull"). */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
