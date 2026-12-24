import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

try {
  // Clean the whole output so stale hashed chunks never inflate local audits.
  rmSync("dist", { recursive: true, force: true });
} catch { /* dist may not exist yet */ }
mkdirSync("dist", { recursive: true });

const proc = Bun.spawnSync(["bun", "build", "./index.html", "--outdir=dist", "--minify", "--splitting", "--target=browser", "--production"], {
  stdout: "inherit",
  stderr: "inherit",
});
if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1);

const mediaCandidates = ["node_modules/blockly/media", "../../node_modules/blockly/media"];
for (const dir of mediaCandidates) {
  if (existsSync(dir)) {
    rmSync("dist/media", { recursive: true, force: true });
    cpSync(dir, "dist/media", { recursive: true });
    break;
  }
}
