import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");

describe("native Tauri bridge (versioned, defensive)", () => {
  test("native bridge is versioned, uses invoke, and never throws", () => {
    const native = src("native.ts");
    expect(native).toContain("NATIVE_API_VERSION = 1");
    expect(native).toContain('invoke("core_info")');
    expect(native).toContain('invoke("save_export_file"');
    expect(native).toContain("apiVersion !== NATIVE_API_VERSION");
    expect(native).toContain("catch");
    expect(native).toContain("not_available");
    expect(native).toContain("bridge_error");
  });

  test("export saving has native, web-download and error outcomes with localized feedback", () => {
    const dl = src("download.ts");
    expect(dl).toContain("saveExportFile");
    expect(dl).toContain("isTauriApp()");
    expect(dl).toContain("triggerDownload");
    expect(dl).toContain("copyText");
    expect(dl).toContain('mode: "error"');
    const ex = src("components/ExportDialog.tsx");
    expect(ex).toContain('data-testid="export-save-notice"');
    expect(ex).toContain('data-testid="export-android-hint"');
    expect(ex).toContain("saveFailedBody");
    expect(ex).not.toContain("triggerDownload");
  });

  test("Rust commands expose typed versioned core info and safe export save", () => {
    const lib = readFileSync(new URL("../../../src-tauri/src/lib.rs", import.meta.url), "utf8");
    expect(lib).toContain("api_version");
    expect(lib).toContain("core_info");
    expect(lib).toContain("save_export_file");
    expect(lib).toContain("SaveOutcome");
    expect(lib).toContain("tauri::generate_handler![app_info, core_info, save_export_file]");
    expect(lib).not.toContain(".unwrap()");
    expect(lib).not.toContain("panic!");
    const io = readFileSync(new URL("../../../src-tauri/src/native_io.rs", import.meta.url), "utf8");
    expect(io).toContain("sanitize_export_name");
    expect(io).toContain("decode_base64");
    expect(io).toContain("write_atomic");
    expect(io).toContain("MAX_EXPORT_BYTES");
  });

  test("bytesToBase64 works for UTF-8 bytes", async () => {
    // Import pure helper without a window/Tauri environment.
    const mod = await import("../src/native");
    const bytes = new TextEncoder().encode("سلام دنیا");
    const b64 = mod.bytesToBase64(bytes);
    expect(b64).toBe(Buffer.from(bytes).toString("base64"));
  });
});
