#!/usr/bin/env bun
// Builds a CycloneDX 1.5-style software bill of materials from bun.lock.
// Usage: bun run scripts/sbom.ts [--out docs/sbom.json]
import { readFileSync, writeFileSync } from "node:fs";
import { APP_NAME, APP_VERSION } from "../packages/core/src/health";

const args = process.argv.slice(2);
const outFlag = args.indexOf("--out");
const outPath = outFlag >= 0 && args[outFlag + 1] ? args[outFlag + 1] : "docs/sbom.json";

const raw = readFileSync(new URL("../bun.lock", import.meta.url), "utf8");
const cleaned = raw.replace(/,\s*([}\]])/g, "$1");
const lock = JSON.parse(cleaned);
const packages: Record<string, any[]> = lock.packages ?? {};

interface Component {
  type: "library";
  name: string;
  version: string;
  purl: string;
  scope?: "required" | "optional";
  hashes?: Array<{ alg: "SHA-512"; content: string }>;
  licenses?: unknown[];
}

function parseSpec(spec: string): { name: string; version: string } | null {
  if (!spec || spec.includes("workspace:")) return null;
  const at = spec.lastIndexOf("@");
  if (at <= 0) return null;
  const name = spec.slice(0, at);
  const version = spec.slice(at + 1);
  if (!name || !version || version.startsWith("workspace:")) return null;
  return { name, version };
}

const components: Component[] = [];
const seen = new Map<string, number>();
for (const [key, entry] of Object.entries(packages)) {
  if (!Array.isArray(entry) || !entry[0]) continue;
  const parsed = parseSpec(String(entry[0]));
  if (!parsed) continue;
  if (parsed.name.startsWith("@pythonia/")) continue;
  const baseName = key.split(" ")[0];
  const baseVersion = entry[0].includes("@") ? parsed.version : "";
  const name = parsed.name;
  const version = parsed.version;
  const purl = `pkg:npm/${name.includes("/") ? encodeURIComponent(name).replace("%2F", "/") : name}@${version}`;
  const count = seen.get(purl) ?? 0;
  seen.set(purl, count + 1);
  if (count > 0) continue; // same name@version is one component
  const integrity = typeof entry[3] === "string" && entry[3].startsWith("sha512-") ? entry[3].slice(7) : "";
  const comp: Component = { type: "library", name, version, purl };
  if (integrity) comp.hashes = [{ alg: "SHA-512", content: integrity }];
  components.push(comp);
}

components.sort((a, b) => (a.purl < b.purl ? -1 : a.purl > b.purl ? 1 : 0));

const sbom = {
  bomFormat: "CycloneDX" as const,
  specVersion: "1.5" as const,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: "Pythonia", name: "scripts/sbom.ts", version: APP_VERSION }],
    component: {
      type: "application",
      name: APP_NAME.toLowerCase(),
      version: APP_VERSION,
      purl: `pkg:npm/pythonia@${APP_VERSION}`,
    },
  },
  components,
};

writeFileSync(outPath, JSON.stringify(sbom, null, 2) + "\n", "utf8");
console.log(`Wrote ${outPath}: ${components.length} npm components (${APP_NAME} ${APP_VERSION})`);
