#!/usr/bin/env bun
import { health } from "./health";
import { startServer } from "./server";
import { parseProject } from "./ir";
import { summarizeDiagnostics, validateProject } from "./validator";
import { diagnosticText, fixLabel } from "./diagnostics-i18n";
import { exportSingleFile } from "./export";
import { ExportFsError, exportProjectToDirectory } from "./export-fs";
import { runProjectOnce } from "./runner";
import { importErrorText } from "./importer";
import { importPythonDirectory, importPythonFile } from "./importer-fs";
import { serializeProject } from "./ir";
import { statSync } from "node:fs";
import { runProjectTests } from "./testing-runner";

const args = process.argv.slice(2);
const cmd = args[0] ?? "help";

async function main() {
  switch (cmd) {
    case "version":
      console.log(JSON.stringify(health()));
      break;
    case "serve":
      startServer(Number(args[1] ?? process.env.PORT ?? 4173));
      break;
    case "validate": {
      const file = args[1];
      const fa = args.includes("--fa");
      if (!file) {
        console.error("usage: pythonia validate <project.pythonia.json> [--fa]");
        process.exit(2);
      }
      const text = await Bun.file(file).text().catch(() => null);
      if (text === null) {
        console.error("Could not read project file: " + file);
        process.exit(2);
      }
      const parsed = parseProject(text);
      if (!parsed.ok) {
        console.error(fa ? "فایل پروژه خوانده نشد یا خراب است." : "This project file is corrupt or not a Pythonia project.");
        process.exit(1);
      }
      const diags = validateProject(parsed.project);
      const sum = summarizeDiagnostics(diags);
      for (const d of diags) {
        const txt = diagnosticText(d, fa ? "fa" : "en");
        console.log(`[${d.severity}] ${d.code}: ${txt.title}${d.path ? " (" + d.path + ")" : ""}`);
        console.log(`  ${txt.detail}`);
        const fix = fixLabel(d, fa ? "fa" : "en");
        if (fix) console.log(`  ${fa ? "اصلاح پیشنهادی" : "Suggested fix"}: ${fix}`);
      }
      console.log(
        fa
          ? `نتیجه: ${sum.errors} خطا، ${sum.warnings} هشدار`
          : `Result: ${sum.errors} error${sum.errors === 1 ? "" : "s"}, ${sum.warnings} warning${sum.warnings === 1 ? "" : "s"}`,
      );
      process.exit(sum.errors > 0 ? 1 : 0);
      break;
    }
    case "export": {
      const rest = args.slice(1);
      const positionals: string[] = [];
      let zipPath = "";
      let single = false;
      let force = false;
      let fa = false;
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === "--zip") zipPath = rest[++i] ?? "";
        else if (a === "--single") single = true;
        else if (a === "--force") force = true;
        else if (a === "--fa") fa = true;
        else positionals.push(a);
      }
      const file = positionals[0];
      if (!file) {
        console.error("usage: pythonia export <project.json> <outDir> [--zip file.zip] [--force] | --single [fileId]");
        process.exit(2);
      }
      const text = await Bun.file(file).text().catch(() => null);
      if (text === null) {
        console.error("Could not read project file: " + file);
        process.exit(2);
      }
      const parsed = parseProject(text);
      if (!parsed.ok) {
        console.error(fa ? "فایل پروژه خوانده نشد یا خراب است." : "This project file is corrupt or not a Pythonia project.");
        process.exit(1);
      }
      const diags = validateProject(parsed.project);
      const sum = summarizeDiagnostics(diags);
      if (single) {
        const out = exportSingleFile(parsed.project, positionals[1]);
        if (!out) {
          console.error(fa ? "فایلی برای خروجی گرفتن پیدا نشد." : "No Python file to export.");
          process.exit(1);
        }
        process.stdout.write(out.content);
        break;
      }
      const outDir = positionals[1];
      if (!outDir) {
        console.error("usage: pythonia export <project.json> <outDir> [--zip file.zip] [--force]");
        process.exit(2);
      }
      if (sum.errors > 0) {
        console.error(
          fa
            ? `توجه: ${sum.errors} خطا در بررسی پروژه هست؛ کد خروجی ممکن است تا رفع آن‌ها اجرا نشود.`
            : `Note: ${sum.errors} project check error${sum.errors === 1 ? "" : "s"} — exported code may not run until they are fixed.`,
        );
      }
      try {
        const res = exportProjectToDirectory(parsed.project, outDir, { force, zipPath: zipPath || undefined });
        for (const f of res.files) console.log("wrote " + f);
        if (res.zipPath) console.log("wrote " + res.zipPath);
      } catch (err) {
        if (err instanceof ExportFsError) {
          console.error(err.message);
          process.exit(1);
        }
        throw err;
      }
      break;
    }
    case "run": {
      const rest = args.slice(1);
      const positionals: string[] = [];
      let filePath = "";
      let stdin: string | undefined;
      let timeoutMs = 10_000;
      let fa = false;
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === "--file") filePath = rest[++i] ?? "";
        else if (a === "--stdin") stdin = rest[++i] ?? "";
        else if (a === "--timeout") timeoutMs = Number(rest[++i] ?? 10000) || 10000;
        else if (a === "--fa") fa = true;
        else positionals.push(a);
      }
      const file = positionals[0];
      if (!file) {
        console.error("usage: pythonia run <project.json> [--file path] [--stdin text] [--timeout ms] [--fa]");
        process.exit(2);
      }
      const text = await Bun.file(file).text().catch(() => null);
      if (text === null) {
        console.error("Could not read project file: " + file);
        process.exit(2);
      }
      const parsed = parseProject(text);
      if (!parsed.ok) {
        console.error(fa ? "فایل پروژه خوانده نشد یا خراب است." : "This project file is corrupt or not a Pythonia project.");
        process.exit(1);
      }
      const res = await runProjectOnce(parsed.project, {
        filePath: filePath || undefined,
        stdin,
        timeoutMs,
      });
      for (const c of res.chunks) {
        if (c.stream === "stdout") process.stdout.write(c.text);
        else if (c.stream === "stderr") process.stderr.write(c.text);
      }
      if (res.error) {
        const L = fa ? "fa" : "en";
        console.error(`\n${res.error.title[L]}\n${res.error.detail[L]}\n${res.error.hint[L]}`);
        for (const f of res.error.frames) {
          console.error(`  ${fa ? "در" : "at"} ${f.path}:${f.line}${f.nodeId ? " (" + f.nodeId + ")" : ""}`);
        }
        process.exit(1);
      }
      process.exit(res.status === "exited" ? (res.exitCode ?? 0) : 1);
      break;
    }
    case "import": {
      const rest = args.slice(1);
      const positionals: string[] = [];
      let name = "";
      let outFile = "";
      let fa = false;
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === "--name") name = rest[++i] ?? "";
        else if (a === "--out") outFile = rest[++i] ?? "";
        else if (a === "--fa") fa = true;
        else positionals.push(a);
      }
      const target = positionals[0];
      if (!target) {
        console.error("usage: pythonia import <file.py | folder> [--name Name] [--out project.json] [--fa]");
        process.exit(2);
      }
      let isDir = false;
      try { isDir = statSync(target).isDirectory(); } catch {
        console.error(fa ? `مسیر «${target}» پیدا نشد.` : `Path not found: ${target}`);
        process.exit(2);
      }
      const result = isDir
        ? importPythonDirectory(target, { name: name || undefined })
        : importPythonFile(target, { name: name || undefined });
      if (!result.ok || !result.project) {
        if (result.error) console.error(importErrorText(result.error, fa ? "fa" : "en"));
        else {
          const code = result.errorCode ?? "import_failed";
          const msg = code === "python_not_found"
            ? (fa ? "پایتون پیدا نشد؛ برای import کردن به پایتون نیاز است." : "Python was not found; importing needs Python installed.")
            : code === "no_python_files"
              ? (fa ? "هیچ فایل پایتونی در این مسیر پیدا نشد." : "No Python files were found in that path.")
              : (fa ? `import ناموفق بود: ${code}` : `Import failed: ${code}`);
          console.error(msg);
        }
        process.exit(1);
      }
      const report = result.report;
      const imported = report.files.filter((f) => !f.error).length;
      if (outFile) {
        await Bun.write(outFile, serializeProject(result.project));
      }
      if (fa) {
        console.log(`وارد شد: ${imported} فایل${report.rawStatements + report.rawExpressions ? `، ${report.rawStatements + report.rawExpressions} قطعه کد خام حفظ شد` : ""}${report.commentsPreserved ? `، ${report.commentsPreserved} کامنت حفظ شد` : ""}`);
        if (report.skipped.length) console.log(`رد شد: ${report.skipped.length} فایل غیرپایتونی/نادیده‌گرفته‌شده`);
        if (report.errors.length) console.log(`خطا: ${report.errors.length} فایل خوانده نشد`);
        if (outFile) console.log(`پروژه در ${outFile} ذخیره شد.`);
      } else {
        console.log(`Imported ${imported} file${imported === 1 ? "" : "s"}${report.rawStatements + report.rawExpressions ? `, preserved ${report.rawStatements + report.rawExpressions} raw code piece(s)` : ""}${report.commentsPreserved ? `, kept ${report.commentsPreserved} comment(s)` : ""}`);
        if (report.skipped.length) console.log(`Skipped ${report.skipped.length} non-Python/ignored path(s)`);
        if (report.errors.length) console.log(`Could not parse ${report.errors.length} file(s)`);
        if (outFile) console.log(`Project saved to ${outFile}`);
      }
      process.exit(report.errors.length > 0 && imported === 0 ? 1 : 0);
      break;
    }
    case "test": {
      const rest = args.slice(1);
      const fa = rest.includes("--fa");
      const file = rest.find((a) => !a.startsWith("--"));
      if (!file) {
        console.error("usage: pythonia test <project.json> [--fa]");
        process.exit(2);
      }
      const text = await Bun.file(file).text().catch(() => null);
      if (text === null) {
        console.error("Could not read project file: " + file);
        process.exit(2);
      }
      const parsed = parseProject(text);
      if (!parsed.ok) {
        console.error(fa ? "فایل پروژه خوانده نشد یا خراب است." : "This project file is corrupt or not a Pythonia project.");
        process.exit(1);
      }
      const res = await runProjectTests(parsed.project);
      if (res.error && res.total === 0) {
        console.error(fa ? "هیچ تابع آزمونی پیدا نشد." : "No test functions found.");
        process.exit(1);
      }
      for (const r of res.results) {
        const okMark = r.status === "passed" ? "PASS" : "FAIL";
        console.log(`[${okMark}] ${r.filePath}::${r.name}${r.status === "failed" ? ` — ${r.errorType ?? "Error"}: ${r.message ?? ""}` : ""}`);
        if (r.status === "failed" && r.frames?.length) {
          for (const f of r.frames) console.log(`    ${fa ? "در" : "at"} ${f.path}:${f.line}${f.nodeId ? " (" + f.nodeId + ")" : ""}`);
        }
      }
      console.log(fa
        ? `نتیجه: ${res.passed} قبول، ${res.failed} رد`
        : `Result: ${res.passed} passed, ${res.failed} failed`);
      process.exit(res.ok ? 0 : 1);
      break;
    }
    default:
      console.log("Pythonia CLI — commands: version | validate <file> [--fa] | test <file> [--fa] | export <file> <outDir> [--zip file.zip] [--force] | export <file> --single [fileId] | run <file> [--file path] [--stdin text] [--timeout ms] [--fa] | import <path> [--name Name] [--out project.json] [--fa] | serve [port]");
  }
}
main();
