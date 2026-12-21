// Release update manifest: parsing, semver checks, platform assets and
// SHA-256 checksum verification. Pure web/browser-safe (uses Web Crypto).

export type UpdatePlatform = "windows" | "macos" | "linux";

export interface UpdateAsset {
  url: string;
  sha256: string;
  size?: number;
  filename?: string;
}

export interface UpdateManifest {
  schemaVersion: 1;
  version: string;
  pubDate?: string;
  notes: { en: string; fa: string };
  assets: Partial<Record<UpdatePlatform, UpdateAsset>>;
}

export type ParseManifestResult =
  | { ok: true; manifest: UpdateManifest }
  | { ok: false; error: string };

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const SHA256_RE = /^[0-9a-f]{64}$/i;

/** Returns -1/0/1, or null when either version is not valid semver. */
export function compareSemver(a: string, b: string): number | null {
  const ma = a.trim().match(SEMVER_RE);
  const mb = b.trim().match(SEMVER_RE);
  if (!ma || !mb) return null;
  for (let i = 1; i <= 3; i++) {
    const diff = Number(ma[i]) - Number(mb[i]);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  const pa = ma[4];
  const pb = mb[4];
  if (!pa && !pb) return 0;
  if (!pa) return 1; // release > prerelease
  if (!pb) return -1;
  const as = pa.split(".");
  const bs = pb.split(".");
  const len = Math.max(as.length, bs.length);
  for (let i = 0; i < len; i++) {
    const x = as[i];
    const y = bs[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) {
      const d = Number(x) - Number(y);
      if (d !== 0) return d < 0 ? -1 : 1;
    } else if (nx !== ny) {
      return nx ? -1 : 1; // numeric identifiers have lower precedence
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseUpdateManifest(value: unknown): ParseManifestResult {
  if (!value || typeof value !== "object") return { ok: false, error: "not_object" };
  const m = value as Record<string, any>;
  if (m.schemaVersion !== 1) return { ok: false, error: "bad_schema" };
  if (typeof m.version !== "string" || compareSemver(m.version, "0.0.0") === null) return { ok: false, error: "bad_version" };
  if (!m.notes || typeof m.notes !== "object" || typeof m.notes.en !== "string" || typeof m.notes.fa !== "string") {
    return { ok: false, error: "bad_notes" };
  }
  if (!m.assets || typeof m.assets !== "object") return { ok: false, error: "bad_assets" };
  const assets: Partial<Record<UpdatePlatform, UpdateAsset>> = {};
  let count = 0;
  for (const platform of ["windows", "macos", "linux"] as UpdatePlatform[]) {
    const raw = m.assets[platform];
    if (raw === undefined || raw === null) continue;
    if (typeof raw !== "object") return { ok: false, error: "bad_asset" };
    if (typeof raw.url !== "string" || !isHttpUrl(raw.url)) return { ok: false, error: "bad_asset_url" };
    if (typeof raw.sha256 !== "string" || !SHA256_RE.test(raw.sha256)) return { ok: false, error: "bad_asset_sha256" };
    if (raw.size !== undefined && (typeof raw.size !== "number" || !Number.isFinite(raw.size) || raw.size < 0)) {
      return { ok: false, error: "bad_asset_size" };
    }
    assets[platform] = {
      url: raw.url,
      sha256: raw.sha256.toLowerCase(),
      ...(raw.size !== undefined ? { size: raw.size } : {}),
      ...(typeof raw.filename === "string" && raw.filename.trim() ? { filename: raw.filename.trim() } : {}),
    };
    count += 1;
  }
  if (count === 0) return { ok: false, error: "no_assets" };
  return {
    ok: true,
    manifest: {
      schemaVersion: 1,
      version: m.version.replace(/^v/, ""),
      ...(typeof m.pubDate === "string" ? { pubDate: m.pubDate } : {}),
      notes: { en: m.notes.en, fa: m.notes.fa },
      assets,
    },
  };
}

export function selectAsset(manifest: UpdateManifest, platform: UpdatePlatform): UpdateAsset | null {
  return manifest.assets[platform] ?? null;
}

export interface UpdateCheckResult {
  available: boolean;
  current: string;
  latest: string;
  notes?: { en: string; fa: string };
  asset?: UpdateAsset | null;
}

export function checkForUpdate(currentVersion: string, manifest: UpdateManifest, platform: UpdatePlatform): UpdateCheckResult {
  const cmp = compareSemver(currentVersion, manifest.version);
  if (cmp === null) {
    return { available: false, current: currentVersion, latest: manifest.version };
  }
  const available = cmp < 0;
  return {
    available,
    current: currentVersion,
    latest: manifest.version,
    ...(available ? { notes: manifest.notes, asset: selectAsset(manifest, platform) } : {}),
  };
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  // Ensure a plain ArrayBuffer-backed view for Web Crypto in all runtimes.
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy.buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyUpdateFile(data: string | Uint8Array, expectedSha256: string): Promise<boolean> {
  const expected = expectedSha256.trim().toLowerCase();
  if (!SHA256_RE.test(expected)) return false;
  const actual = await sha256Hex(data);
  // Constant-time-ish comparison over equal-length hex strings.
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export function formatSha256Sums(files: Array<{ name: string; sha256: string }>): string {
  return files
    .slice()
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((f) => `${f.sha256.toLowerCase()}  ${f.name}`)
    .join("\n") + "\n";
}

export interface ManifestInput {
  version: string;
  pubDate?: string;
  notes: { en: string; fa: string };
  assets: Partial<Record<UpdatePlatform, { url: string; sha256: string; size?: number; filename?: string }>>;
}

/** Builds a validated manifest (used by the release script). */
export function buildUpdateManifest(input: ManifestInput): UpdateManifest {
  const parsed = parseUpdateManifest({ schemaVersion: 1, ...input });
  if (!parsed.ok) throw new Error("Invalid update manifest: " + parsed.error);
  return parsed.manifest;
}
