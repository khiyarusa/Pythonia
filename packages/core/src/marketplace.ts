// Stage 28 — Signed marketplace packs & trust: manifest schema, ECDSA P-256
// signatures, permissions, review checklist, local ratings, update channels
// and offline cache parsing. Pure/web-safe so UI and tests share it.

import { canonicalJson } from "./gallery";
import { compareSemver } from "./updater";
import { normalizeDependencies, packageById } from "./packages";
import { getTemplate } from "./templates";
import { scanTextForSecrets } from "./audit";

export type PackPermission = "network" | "filesystem" | "env-read" | "desktop" | "clipboard" | "shell";
export type PackCategory = "web" | "data" | "bots" | "games" | "automation" | "ai" | "learning";
export type UpdateChannel = "stable" | "beta" | "nightly";

export interface BiText { en: string; fa: string }

export interface PackPermissionInfo {
  id: PackPermission;
  risk: "low" | "medium" | "high";
  name: BiText;
  desc: BiText;
}

export const PACK_PERMISSIONS: Record<PackPermission, PackPermissionInfo> = {
  network: {
    id: "network", risk: "medium",
    name: { en: "Internet access", fa: "دسترسی به اینترنت" },
    desc: { en: "The pack's templates can fetch web pages or call online services.", fa: "قالب‌های این بسته می‌توانند صفحه وب بگیرند یا سرویس آنلاین صدا بزنند." },
  },
  filesystem: {
    id: "filesystem", risk: "medium",
    name: { en: "Files in project", fa: "فایل‌های پروژه" },
    desc: { en: "Reads and writes files inside the project's safe folder.", fa: "فایل‌ها را داخل پوشه امن پروژه می‌خواند و می‌نویسد." },
  },
  "env-read": {
    id: "env-read", risk: "medium",
    name: { en: "Reads .env names", fa: "خواندن نام‌های .env" },
    desc: { en: "Reads secret key names from your local .env (values are never stored in blocks or exports).", fa: "نام کلیدهای محرمانه را از ‎.env‎ محلی می‌خواند (مقدارها هرگز در بلوک‌ها یا خروجی ذخیره نمی‌شوند)." },
  },
  desktop: {
    id: "desktop", risk: "low",
    name: { en: "Opens a window", fa: "باز کردن پنجره" },
    desc: { en: "Can open a desktop window, for example a game or chart window.", fa: "می‌تواند پنجره دسکتاپ باز کند، مثلاً پنجره بازی یا نمودار." },
  },
  clipboard: {
    id: "clipboard", risk: "low",
    name: { en: "Clipboard", fa: "کلیپ‌بورد" },
    desc: { en: "Copies small results to the clipboard.", fa: "نتیجه‌های کوچک را در کلیپ‌بورد کپی می‌کند." },
  },
  shell: {
    id: "shell", risk: "high",
    name: { en: "System commands", fa: "فرمان‌های سیستم" },
    desc: { en: "Can run commands on your computer. Only approved packs with a clear safety note should ask for this.", fa: "می‌تواند روی رایانه‌ات فرمان اجرا کند. فقط بسته‌های تأییدشده با توضیح ایمنی روشن باید این را بخواهند." },
  },
};

export const PACK_CATEGORIES: PackCategory[] = ["web", "data", "bots", "games", "automation", "ai", "learning"];
export const UPDATE_CHANNELS: UpdateChannel[] = ["stable", "beta", "nightly"];

export interface PackDefinition {
  schemaVersion: 1;
  id: string;
  version: string;
  channel?: UpdateChannel;
  name: BiText;
  desc: BiText;
  author: string;
  category: PackCategory;
  tags: string[];
  permissions: PackPermission[];
  dependencies: string[];
  templateIds: string[];
  safety?: BiText;
  seedRatings?: number[];
  publishedAt?: string;
}

export interface SignedPack extends PackDefinition {
  signature: string;
}

export interface PackIssue {
  code: string;
  message: BiText;
}

const PACK_ID_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;
const MAX_PACK_TOKEN = 120_000;

export interface SignedPackPayloadInput {
  v: 1;
  id: string;
  version: string;
  channel: UpdateChannel;
  name: BiText;
  desc: BiText;
  author: string;
  category: PackCategory;
  tags: string[];
  permissions: PackPermission[];
  dependencies: string[];
  templateIds: string[];
  safety: BiText | null;
  seedRatings: number[];
  publishedAt: string | null;
}

/** Deterministic canonical payload hashed by the ECDSA signature. */
export function packSigningPayload(pack: PackDefinition): string {
  const payload: SignedPackPayloadInput = {
    v: 1,
    id: String(pack.id ?? ""),
    version: String(pack.version ?? ""),
    channel: pack.channel ?? "stable",
    name: { en: pack.name?.en ?? "", fa: pack.name?.fa ?? "" },
    desc: { en: pack.desc?.en ?? "", fa: pack.desc?.fa ?? "" },
    author: String(pack.author ?? ""),
    category: pack.category,
    tags: [...(pack.tags ?? [])].map(String).sort(),
    permissions: [...(pack.permissions ?? [])].map(String).sort() as PackPermission[],
    dependencies: [...(pack.dependencies ?? [])].map(String),
    templateIds: [...(pack.templateIds ?? [])].map(String),
    safety: pack.safety ? { en: pack.safety.en ?? "", fa: pack.safety.fa ?? "" } : null,
    seedRatings: [...(pack.seedRatings ?? [])].map(Number),
    publishedAt: pack.publishedAt ?? null,
  };
  return canonicalJson(payload);
}

function base64UrlToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function publicKeyFor(jwk: JsonWebKey): Promise<CryptoKey> {
  const key = JSON.stringify(jwk);
  let cached = keyCache.get(key);
  if (!cached) {
    cached = crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    keyCache.set(key, cached);
  }
  return cached;
}

export async function verifyPackPayload(payload: string, signatureB64Url: string, publicJwk: JsonWebKey): Promise<boolean> {
  try {
    if (!signatureB64Url || /[^A-Za-z0-9_-]/.test(signatureB64Url)) return false;
    const key = await publicKeyFor(publicJwk);
    const sig = base64UrlToBytes(signatureB64Url);
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sig as unknown as BufferSource,
      new TextEncoder().encode(payload) as unknown as BufferSource,
    );
  } catch {
    return false;
  }
}

export async function verifyPackSignature(pack: PackDefinition, publicJwk: JsonWebKey): Promise<"verified" | "invalid" | "unsigned"> {
  const sig = (pack as SignedPack).signature;
  if (!sig) return "unsigned";
  const ok = await verifyPackPayload(packSigningPayload(pack), sig, publicJwk);
  return ok ? "verified" : "invalid";
}

export async function signPackDefinition(pack: PackDefinition, privateJwk: JsonWebKey): Promise<SignedPack> {
  const key = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(packSigningPayload(pack)) as unknown as BufferSource,
  );
  return { ...pack, signature: bytesToBase64Url(new Uint8Array(sig)) };
}

/** Validates a pack's metadata, permissions, dependencies, templates and safety. */
export function validatePackDefinition(pack: PackDefinition): PackIssue[] {
  const issues: PackIssue[] = [];
  const push = (code: string, en: string, fa: string) => issues.push({ code, message: { en, fa } });
  if (!pack || typeof pack !== "object") {
    push("not_object", "The pack manifest is missing.", "مانیفست بسته وجود ندارد.");
    return issues;
  }
  if (pack.schemaVersion !== 1) push("bad_schema", "Unsupported pack format version.", "نسخه قالب بسته پشتیبانی نمی‌شود.");
  if (typeof pack.id !== "string" || !PACK_ID_RE.test(pack.id)) {
    push("bad_id", "Pack ids use lowercase letters, numbers and dashes (3-48 characters).", "شناسه بسته فقط حرف کوچک انگلیسی، عدد و خط تیره دارد (۳ تا ۴۸ نویسه).");
  }
  if (typeof pack.version !== "string" || compareSemver(pack.version, "0.0.0") === null) {
    push("bad_version", "Pack version must be a valid semver like 1.0.0.", "نسخه بسته باید مثل 1.0.0 معتبر باشد.");
  }
  if (pack.channel !== undefined && !UPDATE_CHANNELS.includes(pack.channel)) {
    push("bad_channel", "Pack update channel must be stable, beta or nightly.", "کانال به‌روزرسانی بسته باید stable، beta یا nightly باشد.");
  }
  if (!pack.name?.en?.trim() || !pack.name?.fa?.trim()) push("missing_name", "The pack needs a name in English and Persian.", "بسته به نام انگلیسی و فارسی نیاز دارد.");
  else if (!/[\u0600-\u06FF]/.test(pack.name.fa)) push("name_fa", "The Persian pack name must contain Persian text.", "نام فارسی بسته باید متن فارسی داشته باشد.");
  if (!pack.desc?.en?.trim() || !pack.desc?.fa?.trim()) push("missing_desc", "The pack needs a description in English and Persian.", "بسته به توضیح انگلیسی و فارسی نیاز دارد.");
  if (!pack.author || typeof pack.author !== "string" || !pack.author.trim()) push("missing_author", "The pack needs an author name.", "بسته به نام سازنده نیاز دارد.");
  if (!PACK_CATEGORIES.includes(pack.category)) push("bad_category", "Choose a valid pack category.", "یک دسته معتبر برای بسته انتخاب کن.");
  if (!Array.isArray(pack.tags) || pack.tags.length > 10 || pack.tags.some((t) => typeof t !== "string" || !t.trim())) {
    push("bad_tags", "Pack tags must be up to 10 short words.", "برچسب‌های بسته باید حداکثر ۱۰ کلمه کوتاه باشند.");
  }
  if (!Array.isArray(pack.permissions)) push("bad_permissions", "Pack permissions must be a list.", "مجوزهای بسته باید فهرست باشند.");
  else {
    const unknown = pack.permissions.filter((p) => !(p in PACK_PERMISSIONS));
    if (unknown.length) push("unknown_permission", `Unknown permission(s): ${unknown.join(", ")}.`, `مجوز ناشناخته: ${unknown.join("، ")}.`);
    const high = pack.permissions.filter((p) => PACK_PERMISSIONS[p]?.risk === "high");
    if (high.length && (!pack.safety?.en?.trim() || !pack.safety?.fa?.trim())) {
      push("missing_safety", "Packs asking for high-risk permissions need a plain-language safety note.", "بسته‌هایی که مجوز پرخطر می‌خواهند باید توضیح ایمنی ساده داشته باشند.");
    }
  }
  if (pack.safety !== undefined && (!pack.safety?.en?.trim() || !pack.safety?.fa?.trim())) {
    push("bad_safety", "Safety notes need both English and Persian text.", "توضیح ایمنی باید متن انگلیسی و فارسی داشته باشد.");
  }
  const deps = normalizeDependencies(pack.dependencies);
  if (!deps.ok) push("bad_dependencies", "Pack dependencies contain an invalid requirement.", "وابستگی‌های بسته یک نیاز نامعتبر دارند.");
  if (!Array.isArray(pack.templateIds)) push("bad_templates", "Pack templates must be a list.", "قالب‌های بسته باید فهرست باشند.");
  else {
    for (const id of pack.templateIds) {
      if (typeof id !== "string" || !getTemplate(id)) push("missing_template", `Template "${id}" is not available in this version.`, `قالب «${id}» در این نسخه موجود نیست.`);
    }
  }
  if (Array.isArray(pack.seedRatings) && pack.seedRatings.some((r) => !Number.isInteger(r) || r < 1 || r > 5)) {
    push("bad_ratings", "Seed ratings must be whole numbers from 1 to 5.", "امتیازهای اولیه باید عدد صحیح ۱ تا ۵ باشند.");
  }
  if (scanTextForSecrets(JSON.stringify(pack)).length > 0) {
    push("contains_secret", "The pack appears to contain an embedded secret. Remove it and use .env.example names only.", "ظاهراً بسته یک مقدار محرمانه داخل خود دارد. آن را حذف کن و فقط نام‌ها را در ‎.env.example‎ بگذار.");
  }
  return issues;
}

export interface ReviewCheck {
  id: string;
  title: BiText;
  ok: boolean;
  detail: BiText;
}

export interface PackReview {
  ok: boolean;
  checks: ReviewCheck[];
  passed: number;
  total: number;
}

/** Runs the marketplace review checklist (metadata, signature, permissions, deps, templates, secrets, size). */
export function reviewPack(pack: PackDefinition, opts: { signatureValid?: boolean } = {}): PackReview {
  const issues = validatePackDefinition(pack);
  const deps = normalizeDependencies(pack?.dependencies ?? []);
  const curatedDeps = deps.dependencies.every((d) => !!packageById(d.split(/[<>=!~\[ ]/)[0]));
  const templatesOk = Array.isArray(pack?.templateIds) && pack.templateIds.length > 0 && pack.templateIds.every((id) => !!getTemplate(id));
  const permissionsOk = Array.isArray(pack?.permissions) && pack.permissions.length > 0 && pack.permissions.every((p) => p in PACK_PERMISSIONS) && issues.every((i) => i.code !== "missing_safety" && i.code !== "unknown_permission");
  const signatureOk = opts.signatureValid === true;
  const secretsOk = scanTextForSecrets(JSON.stringify(pack ?? {})).length === 0;
  const size = JSON.stringify(pack ?? {}).length;
  const checks: ReviewCheck[] = [
    {
      id: "metadata", ok: issues.filter((i) => !["contains_secret"].includes(i.code)).length === 0,
      title: { en: "Clear name, version, author and bilingual copy", fa: "نام، نسخه، سازنده و توضیح دوزبانه روشن" },
      detail: issues.length ? { en: issues[0].message.en, fa: issues[0].message.fa } : { en: "All manifest fields are valid.", fa: "همه فیلدهای مانیفست معتبر هستند." },
    },
    {
      id: "signature", ok: signatureOk,
      title: { en: "Signed by a trusted publisher key", fa: "امضاشده با کلید ناشر مورد اعتماد" },
      detail: signatureOk
        ? { en: "ECDSA P-256 signature verified.", fa: "امضای ECDSA P-256 تأیید شد." }
        : { en: "Signature is missing or doesn't match the manifest.", fa: "امضا وجود ندارد یا با مانیفست نمی‌خواند." },
    },
    {
      id: "permissions", ok: permissionsOk,
      title: { en: "Permissions are declared and explained", fa: "مجوزها اعلام و توضیح داده شده‌اند" },
      detail: permissionsOk
        ? { en: "Every permission has a plain-language explanation.", fa: "هر مجوز توضیح ساده دارد." }
        : { en: "Declare at least one known permission; high-risk ones need a safety note.", fa: "حداقل یک مجوز شناخته‌شده اعلام کن؛ مجوزهای پرخطر به توضیح ایمنی نیاز دارند." },
    },
    {
      id: "dependencies", ok: curatedDeps,
      title: { en: "Only curated, trusted packages", fa: "فقط بسته‌های نرم‌افزاری بررسی‌شده" },
      detail: curatedDeps
        ? { en: "All dependencies are in Pythonia's curated catalog.", fa: "همه وابستگی‌ها در فهرست بررسی‌شده پایتونیا هستند." }
        : { en: "One or more dependencies are not in the curated catalog.", fa: "یک یا چند وابستگی در فهرست بررسی‌شده نیستند." },
    },
    {
      id: "templates", ok: templatesOk,
      title: { en: "Templates exist and open safely", fa: "قالب‌ها وجود دارند و امن باز می‌شوند" },
      detail: templatesOk
        ? { en: "Every included template is available.", fa: "همه قالب‌های داخل بسته موجود هستند." }
        : { en: "A template listed by the pack is missing.", fa: "یکی از قالب‌های این بسته موجود نیست." },
    },
    {
      id: "secrets", ok: secretsOk,
      title: { en: "No embedded secrets or tokens", fa: "بدون کلید یا توکن محرمانه" },
      detail: secretsOk
        ? { en: "Secret scanner found nothing.", fa: "اسکنر اطلاعات محرمانه چیزی پیدا نکرد." }
        : { en: "Remove secrets; use .env.example key names only.", fa: "اطلاعات محرمانه را حذف کن؛ فقط نام کلیدها را در ‎.env.example‎ بگذار." },
    },
    {
      id: "size", ok: size <= 50_000,
      title: { en: "Pack stays light and offline-friendly", fa: "بسته سبک و مناسب آفلاین است" },
      detail: size <= 50_000
        ? { en: `Manifest is ${size} bytes.`, fa: `مانیفست ${size} بایت است.` }
        : { en: "Pack is too large for offline signing.", fa: "بسته برای امضای آفلاین بیش از حد بزرگ است." },
    },
  ];
  const passed = checks.filter((c) => c.ok).length;
  return { ok: passed === checks.length, checks, passed, total: checks.length };
}

// ---------- signed pack text format ----------

export const PACK_PREFIX = "PYIA-PACK1.";

export function serializeSignedPack(pack: SignedPack): string {
  return PACK_PREFIX + bytesToBase64Url(new TextEncoder().encode(JSON.stringify(pack)));
}

export type DecodePackResult =
  | { ok: true; pack: SignedPack; token: string }
  | { ok: false; error: string; pack?: undefined };

function stripPrefix(token: string): string {
  const t = String(token ?? "").trim();
  return t.startsWith(PACK_PREFIX) ? t.slice(PACK_PREFIX.length) : t;
}

/** Decodes and structurally validates a signed pack token (no crypto yet). */
export function decodeSignedPack(input: string): DecodePackResult {
  const raw = String(input ?? "").trim();
  if (!raw) return { ok: false, error: "empty" };
  if (raw.length > MAX_PACK_TOKEN) return { ok: false, error: "too_large" };
  const body = stripPrefix(raw);
  if (!body || !/^[A-Za-z0-9_-]+$/.test(body)) return { ok: false, error: "invalid_format" };
  let parsed: any;
  try {
    parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(body)));
  } catch {
    return { ok: false, error: "invalid_data" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, error: "invalid_data" };
  if (parsed.schemaVersion !== 1 || typeof parsed.signature !== "string" || !parsed.signature) {
    return { ok: false, error: "unsigned" };
  }
  const issues = validatePackDefinition(parsed as PackDefinition);
  if (issues.length > 0) return { ok: false, error: "invalid_manifest:" + issues[0].code };
  const pack = parsed as SignedPack;
  return { ok: true, pack, token: serializeSignedPack(pack) };
}

export type VerifyPackResult =
  | { ok: true; pack: SignedPack; review: PackReview }
  | { ok: false; error: string; review?: undefined };

/** Decodes a signed pack token, verifies its ECDSA signature and runs the review checklist. */
export async function verifySignedPackToken(token: string, publicJwk: JsonWebKey): Promise<VerifyPackResult> {
  const decoded = decodeSignedPack(token);
  if (!decoded.ok) return { ok: false, error: decoded.error };
  const sig = await verifyPackSignature(decoded.pack, publicJwk);
  if (sig !== "verified") return { ok: false, error: "bad_signature" };
  const review = reviewPack(decoded.pack, { signatureValid: true });
  if (!review.ok) return { ok: false, error: "review_failed" };
  return { ok: true, pack: decoded.pack, review };
}

// ---------- ratings ----------

export interface PackRatingSummary {
  average: number;
  count: number;
}

export function summarizePackRatings(ratings: number[]): PackRatingSummary {
  const valid = (ratings ?? []).filter((r) => Number.isInteger(r) && r >= 1 && r <= 5);
  if (valid.length === 0) return { average: 0, count: 0 };
  return {
    average: Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10,
    count: valid.length,
  };
}

export function isValidRating(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

export const MAX_LOCAL_RATINGS_PER_PACK = 20;

export function addPackRating(existing: number[], value: number): number[] | null {
  if (!isValidRating(value)) return null;
  const valid = (existing ?? []).filter(isValidRating);
  // Keep the latest local ratings first; user can rate again without growing forever.
  return [value, ...valid].slice(0, MAX_LOCAL_RATINGS_PER_PACK);
}

export function parsePackRatings(input: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const [id, list] of Object.entries(input as Record<string, unknown>)) {
    if (!PACK_ID_RE.test(id) || !Array.isArray(list)) continue;
    const valid = list.filter((v): v is number => typeof v === "number" && isValidRating(v)).slice(0, MAX_LOCAL_RATINGS_PER_PACK);
    if (valid.length) out[id] = valid;
  }
  return out;
}

// ---------- update channels & installed versions ----------

export function packChannel(pack: Pick<PackDefinition, "channel">): UpdateChannel {
  return pack.channel ?? "stable";
}

const CHANNEL_RANK: Record<UpdateChannel, number> = { stable: 0, beta: 1, nightly: 2 };

/** Stable users see stable packs; beta adds beta; nightly sees all channels. */
export function packsForChannel<T extends PackDefinition>(packs: T[], channel: UpdateChannel): T[] {
  const max = CHANNEL_RANK[channel] ?? 0;
  return packs.filter((p) => CHANNEL_RANK[packChannel(p)] <= max);
}

export function parseUpdateChannel(input: unknown): UpdateChannel {
  return typeof input === "string" && (UPDATE_CHANNELS as string[]).includes(input) ? (input as UpdateChannel) : "stable";
}

export interface PackUpdate {
  pack: PackDefinition;
  from: string;
  to: string;
}

export function checkPackUpdates(installed: Record<string, string>, available: PackDefinition[], channel: UpdateChannel = "stable"): PackUpdate[] {
  const updates: PackUpdate[] = [];
  for (const pack of packsForChannel(available, channel)) {
    const current = installed?.[pack.id];
    if (!current) continue;
    const cmp = compareSemver(current, pack.version);
    if (cmp !== null && cmp < 0) updates.push({ pack, from: current, to: pack.version });
  }
  return updates;
}

export function parseInstalledPacks(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const [id, version] of Object.entries(input as Record<string, unknown>)) {
    if (PACK_ID_RE.test(id) && typeof version === "string" && compareSemver(version, "0.0.0") !== null) {
      out[id] = version.replace(/^v/, "");
    }
  }
  return out;
}

// ---------- offline cache ----------

export interface MarketplaceCache {
  schemaVersion: 1;
  cachedAt: string;
  packs: SignedPack[];
}

export type ParseCacheResult =
  | { ok: true; cache: MarketplaceCache }
  | { ok: false; error: string };

const MAX_CACHE_BYTES = 200_000;

export function buildMarketplaceCache(packs: SignedPack[], now = new Date().toISOString()): MarketplaceCache {
  return { schemaVersion: 1, cachedAt: now, packs: JSON.parse(JSON.stringify(packs)) };
}

export function serializeMarketplaceCache(cache: MarketplaceCache): string {
  return JSON.stringify(cache);
}

export function parseMarketplaceCache(input: string | unknown): ParseCacheResult {
  let value: unknown = input;
  if (typeof input === "string") {
    if (input.length > MAX_CACHE_BYTES) return { ok: false, error: "too_large" };
    try { value = JSON.parse(input); } catch { return { ok: false, error: "bad_json" }; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "not_object" };
  const v = value as any;
  if (v.schemaVersion !== 1) return { ok: false, error: "bad_schema" };
  if (!Array.isArray(v.packs) || v.packs.length > 100) return { ok: false, error: "bad_packs" };
  const packs: SignedPack[] = [];
  const seen = new Set<string>();
  for (const raw of v.packs) {
    if (!raw || typeof raw !== "object" || typeof raw.signature !== "string" || !raw.signature) continue;
    if (seen.has(raw.id)) continue;
    const issues = validatePackDefinition(raw as PackDefinition);
    if (issues.length > 0) continue;
    seen.add(raw.id);
    packs.push(JSON.parse(JSON.stringify(raw)));
  }
  if (packs.length === 0 && v.packs.length > 0) return { ok: false, error: "bad_packs" };
  return {
    ok: true,
    cache: {
      schemaVersion: 1,
      cachedAt: typeof v.cachedAt === "string" ? v.cachedAt : new Date().toISOString(),
      packs,
    },
  };
}
