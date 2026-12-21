import { cpSync, existsSync, rmSync } from "node:fs";

const proc = Bun.spawnSync(["bun", "build", "./index.html", "--outdir=dist", "--minify"], {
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
