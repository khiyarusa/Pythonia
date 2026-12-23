#!/usr/bin/env bun
// Reproducible v5 core benchmark (stage 54/57). Measures the JS core paths
// honestly on the current machine. Output is JSON so CI/docs can compare.
import { createProjectIR, parseProject, serializeProject, type FileNode, type ProjectIR } from "../packages/core/src/ir";
import { generateFileCode, generateProjectFiles } from "../packages/core/src/codegen";
import { validateProject } from "../packages/core/src/validator";
import { buildProjectIndex, searchIndex } from "../packages/core/src/scale";
import {
  exportProjectFiles,
  exportProjectZip,
  generateEnvExample,
  generateGitignore,
  generatePyproject,
  generateReadme,
  generateRequirements,
} from "../packages/core/src/export";

let idSeq = 0;
const nid = () => "n" + ++idSeq;

function makeTree(blocks: number, files: number): ProjectIR {
  const p = createProjectIR("bench", "Bench", "blank");
  const tree: any[] = [];
  let remaining = blocks;
  for (let fi = 0; fi < files; fi++) {
    const count = fi === files - 1 ? remaining : Math.ceil(blocks / files);
    remaining -= count;
    const body: any[] = [];
    for (let i = 0; i < count; i++) {
      body.push({
        id: nid(),
        kind: "assign",
        targets: [{ id: nid(), kind: "name", name: `value_${fi}_${i}` }],
        value: { id: nid(), kind: "const", value: `hello_${fi}_${i}`, ctype: "str" },
      });
    }
    tree.push({ id: nid(), kind: "file", name: "mod_" + fi, body });
  }
  p.tree = tree;
  return p;
}

function timeIt(fn: () => void, iters: number): number {
  fn();
  const t = performance.now();
  for (let i = 0; i < iters; i++) fn();
  return (performance.now() - t) / iters;
}

// 2000-statement single file for codegen/validate/parse
const single = createProjectIR("p", "Bench", "blank");
const f = single.tree[0] as FileNode;
f.body = makeTree(2000, 1).tree[0].kind === "file" ? ((makeTree(2000, 1).tree[0] as FileNode).body) : [];
const code = generateFileCode(f);
const parsedRaw = serializeProject(single);
const big = makeTree(10_000, 80);
const idx = buildProjectIndex(big);

function exportOldWay(project: ProjectIR): number {
  // Pre-v5 behavior: README and .env.example regenerated the whole Python
  // tree each time (3 codegen passes per export).
  const files = generateProjectFiles(project).map((x) => ({ path: x.path, content: x.content }));
  files.push({ path: "README.md", content: generateReadme(project) });
  files.push({ path: "pyproject.toml", content: generatePyproject(project) });
  files.push({ path: "requirements.txt", content: generateRequirements(project) });
  files.push({ path: ".gitignore", content: generateGitignore() });
  const env = generateEnvExample(project);
  if (env) files.push({ path: ".env.example", content: env });
  return files.length;
}

const oldExportMs = timeIt(() => { exportOldWay(big); }, 5);
const newExportMs = timeIt(() => { exportProjectFiles(big); }, 5);
const zipMs = timeIt(() => { exportProjectZip(big); }, 5);

const result = {
  codegen2000StmtsMs: +timeIt(() => { generateFileCode(f); }, 20).toFixed(2),
  validate2000StmtsMs: +timeIt(() => { validateProject(single); }, 20).toFixed(2),
  parse2000StmtsMs: +timeIt(() => { parseProject(parsedRaw); }, 20).toFixed(2),
  codeChars: code.length,
  index10kBlocksMs: +timeIt(() => { buildProjectIndex(big); }, 5).toFixed(2),
  search10kBlocksMs: +timeIt(() => { searchIndex(idx, "hello_7", 40); }, 30).toFixed(2),
  exportFilesOldMs: +oldExportMs.toFixed(2),
  exportFilesNewMs: +newExportMs.toFixed(2),
  exportZip10kMs: +zipMs.toFixed(2),
  rssMb: +(process.memoryUsage().rss / (1024 * 1024)).toFixed(1),
};
console.log(JSON.stringify(result, null, 2));
