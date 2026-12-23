// Cross-platform test preload:
// - Python on Windows writes CRLF to pipes; normalize subprocess text output
//   to LF so tests express one portable newline contract.
// - Force UTF-8 for every python invocation so Persian/Unicode output never
//   depends on the Windows console code page.
const originalSpawnSync = Bun.spawnSync.bind(Bun);

function normalizeBuffer(value: unknown): unknown {
  if (value instanceof Uint8Array) {
    const text = new TextDecoder().decode(value).replace(/\r\n/g, "\n");
    return Buffer.from(text, "utf8");
  }
  if (value instanceof ArrayBuffer) {
    const text = new TextDecoder().decode(new Uint8Array(value)).replace(/\r\n/g, "\n");
    return Buffer.from(text, "utf8");
  }
  return value;
}

function isPythonCommand(cmd: unknown): boolean {
  if (Array.isArray(cmd) && typeof cmd[0] === "string") {
    const base = cmd[0].replace(/\\/g, "/").split("/").pop() ?? "";
    return /^(python|python3|python3\.\d+|python\.exe|py|py\.exe)$/i.test(base);
  }
  return false;
}

(Bun as any).spawnSync = (cmd: any, options: any = {}) => {
  const nextOptions = { ...options };
  if (isPythonCommand(cmd)) {
    nextOptions.env = {
      ...(options.env ?? process.env),
      PYTHONUTF8: "1",
      PYTHONIOENCODING: "utf-8",
    };
  }
  const result = originalSpawnSync(cmd, nextOptions);
  if (result && typeof result === "object") {
    try {
      if ("stdout" in result) (result as any).stdout = normalizeBuffer((result as any).stdout);
      if ("stderr" in result) (result as any).stderr = normalizeBuffer((result as any).stderr);
    } catch {
      // Some spawn results expose read-only getters; return the original.
    }
  }
  return result;
};
