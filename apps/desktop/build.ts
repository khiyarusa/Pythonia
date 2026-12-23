import { cpSync, existsSync, rmSync, readdirSync } from "node:fs";

for (const f of readdirSync("dist", { withFileTypes: false }).catch ? [] : []) { /* noop */ }
try {
  for (const name of readdirSync("dist")) {
    if (/^index-[A-Za-z0-9_-]+\.(js|css)$/.test(name)) rmSync(`dist/${name}`, { force: true });
  }
} catch { /* dist may not exist yet */ }

const proc = Bun.spawnSync(["bun", "build", "./index.html", "--outdir=dist", "--minify", "--splitting"], {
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
