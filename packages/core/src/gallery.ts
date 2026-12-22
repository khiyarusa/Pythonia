// Gallery & community model: signed official templates, local community
// projects, ratings, moderation reports, remix lineage. Pure/browser-safe.

import { generateProjectFiles } from "./codegen";
import {
  createProjectIR,
  isValidProjectIR,
  newId,
  newProjectIRId,
  type ProjectIR,
  type TreeNode,
} from "./ir";
import { instantiateTemplate, listTemplates, getTemplate, type TemplateCategory } from "./templates";
import { TEMPLATE_SIGNATURES, GALLERY_PUBLIC_KEY_JWK } from "./gallery-signatures";

export interface GalleryRatingSummary {
  average: number;
  count: number;
}

export interface GalleryReport {
  reason: string;
  at: string;
}

export interface GalleryItemBase {
  id: string;
  title: { en: string; fa: string };
  desc: { en: string; fa: string };
  author: string;
  tags: string[];
  category: TemplateCategory | "community";
  createdAt: string;
  parentId?: string;
  rootId?: string;
  ratings: number[];
  reports: GalleryReport[];
  official: boolean;
  signed: boolean;
  templateId?: string;
  /** Community snapshot (absent for official template items). */
  project?: ProjectIR;
}

export interface GalleryItem extends GalleryItemBase {}

export interface SignatureVerification {
  status: "verified" | "invalid" | "unsigned";
}

export const MODERATION_REPORT_THRESHOLD = 2;
export const MAX_PUBLISH_BYTES = 600_000;

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map((v) => canonicalJson(v)).join(",") + "]";
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(obj[k])).join(",") + "}";
}

export function templateSigningPayload(templateId: string): string {
  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error("Unknown template: " + templateId);
  const project = instantiateTemplate(templateId, tpl.name.en, "2026-01-01T00:00:00.000Z");
  if (!project) throw new Error("Could not instantiate template: " + templateId);
  const files = generateProjectFiles(project)
    .map((f) => ({ path: f.path, content: f.content }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return canonicalJson({
    v: 1,
    id: tpl.id,
    name: tpl.name,
    desc: tpl.desc,
    dependencies: [...tpl.dependencies].sort(),
    files,
  });
}

function base64UrlToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

let cachedPublicKey: Promise<CryptoKey> | null = null;
function getPublicKey(): Promise<CryptoKey> {
  if (!cachedPublicKey) {
    cachedPublicKey = crypto.subtle.importKey(
      "jwk",
      GALLERY_PUBLIC_KEY_JWK as JsonWebKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
  }
  return cachedPublicKey;
}

export async function verifyPayloadSignature(payload: string, signatureB64Url: string): Promise<boolean> {
  try {
    if (!signatureB64Url) return false;
    const key = await getPublicKey();
    const sig = base64UrlToBytes(signatureB64Url);
    const data = new TextEncoder().encode(payload);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig as unknown as BufferSource, data as unknown as BufferSource);
  } catch {
    return false;
  }
}

export async function verifyTemplateSignature(templateId: string): Promise<SignatureVerification> {
  const sig = TEMPLATE_SIGNATURES[templateId];
  if (!sig) return { status: "unsigned" };
  try {
    const payload = templateSigningPayload(templateId);
    const ok = await verifyPayloadSignature(payload, sig);
    return { status: ok ? "verified" : "invalid" };
  } catch {
    return { status: "invalid" };
  }
}

/** Built-in official gallery items generated from the template catalog. */
export function builtInGalleryItems(): GalleryItem[] {
  const seeds: Record<string, number[]> = {
    greeter: [5, 5, 4, 5, 5, 4],
    todo: [5, 4, 5, 4, 5],
    guessing: [5, 5, 5, 4],
    "data-report": [5, 4, 4, 5, 4, 4],
    "web-api": [4, 5, 4, 5],
    "telegram-bot": [4, 4, 5, 4],
    "file-organizer": [5, 4, 5, 4, 5, 5],
  };
  return listTemplates().map((tpl) => ({
    id: `official:${tpl.id}`,
    title: { ...tpl.name },
    desc: { ...tpl.desc },
    author: "Pythonia Team",
    tags: [...tpl.tags],
    category: tpl.category,
    createdAt: "2026-01-15T00:00:00.000Z",
    ratings: [...(seeds[tpl.id] ?? [5, 4])],
    reports: [],
    official: true,
    signed: true,
    templateId: tpl.id,
  }));
}

// ---------- ratings ----------

export function summarizeRatings(ratings: number[]): GalleryRatingSummary {
  const valid = ratings.filter((r) => Number.isFinite(r) && r >= 1 && r <= 5);
  if (valid.length === 0) return { average: 0, count: 0 };
  return {
    average: Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10,
    count: valid.length,
  };
}

/** Adds a 1..5 star rating. Returns null when the value is not an integer 1..5. */
export function rateItem(item: GalleryItem, value: number, when = new Date().toISOString()): GalleryItem | null {
  if (!Number.isInteger(value) || value < 1 || value > 5) return null;
  return { ...item, ratings: [...item.ratings, value], reports: [...item.reports] };
}

// ---------- moderation ----------

export function reportItem(item: GalleryItem, reason: string, when = new Date().toISOString()): GalleryItem {
  const clean = String(reason ?? "").trim().slice(0, 200) || "Reported by a user";
  return { ...item, ratings: [...item.ratings], reports: [...item.reports, { reason: clean, at: when }] };
}

export function moderationStatus(item: GalleryItem, threshold = MODERATION_REPORT_THRESHOLD): { reports: number; flagged: boolean } {
  return { reports: item.reports.length, flagged: item.reports.length >= threshold };
}

export function searchGallery(items: GalleryItem[], query: string): GalleryItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice();
  return items.filter((it) => {
    return [
      it.title.en, it.title.fa, it.desc.en, it.desc.fa, it.author, it.category,
      ...(it.tags ?? []),
    ].some((s) => String(s ?? "").toLowerCase().includes(q));
  });
}

export function sortGallery(items: GalleryItem[], by: "rating" | "newest" | "name"): GalleryItem[] {
  const copy = items.slice();
  if (by === "newest") copy.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  else if (by === "name") copy.sort((a, b) => a.title.en.localeCompare(b.title.en));
  else {
    copy.sort((a, b) => {
      const ra = summarizeRatings(a.ratings);
      const rb = summarizeRatings(b.ratings);
      return rb.average - ra.average || rb.count - ra.count || a.title.en.localeCompare(b.title.en);
    });
  }
  return copy;
}

// ---------- community items + lineage ----------

export interface PublishInput {
  project: ProjectIR;
  titleEn: string;
  titleFa?: string;
  descEn: string;
  descFa?: string;
  author?: string;
  tags?: string[];
  parentId?: string;
  rootId?: string;
}

export function createCommunityItem(input: PublishInput, now = new Date().toISOString()): GalleryItem {
  if (!isValidProjectIR(input.project)) throw new Error("Cannot publish an invalid project.");
  const snapshot = structuredClone(input.project);
  const size = new TextEncoder().encode(JSON.stringify(snapshot)).length;
  if (size > MAX_PUBLISH_BYTES) throw new Error("Project is too large to publish (" + size + " bytes).");
  const titleEn = (input.titleEn || snapshot.name || "Untitled project").trim().slice(0, 80);
  const descEn = (input.descEn || "").trim().slice(0, 400);
  const tags = (input.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 8);
  return {
    id: "community_" + newId("g"),
    title: { en: titleEn, fa: (input.titleFa || titleEn).trim().slice(0, 80) },
    desc: { en: descEn, fa: (input.descFa || descEn).trim().slice(0, 400) },
    author: (input.author || "Community member").trim().slice(0, 50) || "Community member",
    tags: [...new Set(tags)],
    category: "community",
    createdAt: now,
    ...(input.parentId ? { parentId: input.parentId } : {}),
    ...(input.rootId ? { rootId: input.rootId } : input.parentId ? { rootId: input.rootId ?? input.parentId } : {}),
    ratings: [],
    reports: [],
    official: false,
    signed: false,
    project: snapshot,
  };
}

function regenerateTreeIds(nodes: TreeNode[]): TreeNode[] {
  const remapObjects = (value: any): any => {
    if (Array.isArray(value)) return value.map(remapObjects);
    if (value && typeof value === "object") {
      const out: any = {};
      for (const [k, v] of Object.entries(value)) out[k] = remapObjects(v);
      if (typeof out.kind === "string" && typeof out.id === "string") out.id = newId(out.kind.slice(0, 2));
      return out;
    }
    return value;
  };
  return remapObjects(structuredClone(nodes));
}

export interface RemixMeta {
  remixOfId: string;
  remixOfTitle: string;
  rootId?: string;
  parentId?: string;
}

/** Creates a fresh editable project from a gallery item with new IDs. */
export function remixProjectFromItem(item: GalleryItem, nameOverride?: string): { project: ProjectIR; meta: RemixMeta } | null {
  if (item.official && item.templateId) {
    const tpl = getTemplate(item.templateId);
    if (!tpl) return null;
    const title = nameOverride?.trim() || (`Remix of ${tpl.name.en}`);
    const project = instantiateTemplate(item.templateId, title);
    if (!project) return null;
    return {
      project,
      meta: { remixOfId: item.id, remixOfTitle: tpl.name.en, rootId: item.rootId ?? item.id, parentId: item.id },
    };
  }
  if (!item.project || !isValidProjectIR(item.project)) return null;
  const now = new Date().toISOString();
  const snapshot = structuredClone(item.project);
  const title = nameOverride?.trim() || (`Remix of ${item.title.en}`);
  const project: ProjectIR = {
    ...createProjectIR(newProjectIRId(), title, "blank", now),
    description: snapshot.description ?? item.desc.en,
    tree: regenerateTreeIds(snapshot.tree),
    settings: { ...snapshot.settings, entry: undefined },
    updatedAt: now,
  };
  return {
    project,
    meta: { remixOfId: item.id, remixOfTitle: item.title.en, rootId: item.rootId ?? item.id, parentId: item.id },
  };
}

/** Returns lineage titles from root to the given item, guarding cycles. */
export function lineageFor(item: GalleryItem, allItems: GalleryItem[], maxDepth = 10): string[] {
  const byId = new Map(allItems.map((it) => [it.id, it]));
  const chain: string[] = [];
  const seen = new Set<string>();
  let cur: GalleryItem | undefined = item;
  let depth = 0;
  while (cur && !seen.has(cur.id) && depth < maxDepth) {
    seen.add(cur.id);
    chain.unshift(cur.title.en);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    depth += 1;
  }
  return chain;
}

export function serializeCommunityItems(items: GalleryItem[]): string {
  return JSON.stringify(items.filter((it) => !it.official).map((it) => ({
    ...it,
    // Gallery snapshot is already JSON-safe; keep as-is.
  })));
}

function normalizeCommunityItem(raw: any): GalleryItem | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (raw.official === true) return null;
  if (typeof raw.id !== "string" || !raw.id || raw.id.length > 200) return null;
  if (!isValidProjectIR(raw.project)) return null;
  const titleEn = typeof raw.title?.en === "string" ? raw.title.en.trim().slice(0, 200) : "";
  if (!titleEn) return null;
  const titleFa = typeof raw.title?.fa === "string" && raw.title.fa.trim() ? raw.title.fa.trim().slice(0, 200) : titleEn;
  const descEn = typeof raw.desc?.en === "string" ? raw.desc.en.slice(0, 2000) : "";
  const descFa = typeof raw.desc?.fa === "string" && raw.desc.fa ? raw.desc.fa.slice(0, 2000) : descEn;
  const author = typeof raw.author === "string" && raw.author.trim() ? raw.author.trim().slice(0, 100) : "Community member";
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t: unknown): t is string => typeof t === "string").map((t: string) => t.slice(0, 40)).slice(0, 20)
    : [];
  const ratings = Array.isArray(raw.ratings)
    ? raw.ratings.filter((r: unknown) => typeof r === "number" && Number.isFinite(r) && r >= 1 && r <= 5).slice(0, 2000)
    : [];
  const reports = Array.isArray(raw.reports)
    ? raw.reports
        .filter((r: any) => r && typeof r === "object" && typeof r.reason === "string" && typeof r.at === "string")
        .map((r: any) => ({ reason: r.reason.slice(0, 200), at: r.at.slice(0, 64) }))
        .slice(0, 2000)
    : [];
  return {
    id: raw.id,
    title: { en: titleEn, fa: titleFa },
    desc: { en: descEn, fa: descFa },
    author,
    tags,
    category: typeof raw.category === "string" && raw.category ? (raw.category as GalleryItem["category"]) : "community",
    createdAt: typeof raw.createdAt === "string" && raw.createdAt ? raw.createdAt.slice(0, 64) : "1970-01-01T00:00:00.000Z",
    ...(typeof raw.parentId === "string" ? { parentId: raw.parentId.slice(0, 200) } : {}),
    ...(typeof raw.rootId === "string" ? { rootId: raw.rootId.slice(0, 200) } : {}),
    ratings,
    reports,
    official: false,
    signed: false,
    project: raw.project,
  };
}

export function parseCommunityItems(raw: string | null): GalleryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: GalleryItem[] = [];
    const seen = new Set<string>();
    for (const entry of parsed) {
      const item = normalizeCommunityItem(entry);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length >= 500) break;
    }
    return out;
  } catch {
    return [];
  }
}

export interface GalleryReportStore {
  [itemId: string]: { reason: string; at: string };
}

export function parseReportStore(raw: string | null): GalleryReportStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: GalleryReportStore = {};
    let n = 0;
    for (const [key, value] of Object.entries(parsed)) {
      if (n >= 1000) break;
      if (!key || key.length > 200 || key === "__proto__" || key === "constructor" || key === "prototype") continue;
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const v = value as any;
      out[key] = {
        reason: typeof v.reason === "string" ? v.reason.slice(0, 200) : "",
        at: typeof v.at === "string" ? v.at.slice(0, 64) : "",
      };
      n += 1;
    }
    return out;
  } catch {
    return {};
  }
}
