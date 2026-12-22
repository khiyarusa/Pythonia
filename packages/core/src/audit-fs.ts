// Node/Bun repository secret scanner used by tests and the CI audit script.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { scanTextForSecrets, type SecretFinding } from "./audit";

export interface FileSecretFinding extends SecretFinding {
  file: string;
}

const SKIP_DIRS = new Set(["node_modules", "dist", "target", ".git", "screenshots", "coverage"]);
const SCAN_EXT = /\.(ts|tsx|js|mjs|py|json|toml|md|yml|yaml|css|html|sh|ps1)$/;

/** Scans a source tree for real .env files and embedded secret-like literals. */
export function scanDirectoryForSecrets(root: string): FileSecretFinding[] {
  const findings: FileSecretFinding[] = [];
  const walk = (dir: string) => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      let st: ReturnType<typeof statSync>;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(full);
        continue;
      }
      if (!st.isFile()) continue;
      const rel = relative(root, full).replace(/\\/g, "/");
      if (entry === ".env" || /^\.env\.(?!example$)/.test(entry)) {
        findings.push({ file: rel, kind: "secret-env-file", line: 1, preview: ".env file present" });
        continue;
      }
      if (!SCAN_EXT.test(entry) && entry !== "LICENSE") continue;
      if (entry === "bun.lock" || entry === "package-lock.json") continue;
      let text: string;
      try {
        text = readFileSync(full, "utf8");
      } catch {
        continue;
      }
      for (const hit of scanTextForSecrets(text)) {
        findings.push({ file: rel, ...hit });
      }
    }
  };
  walk(root);
  return findings;
}
