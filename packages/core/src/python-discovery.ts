// Finds a usable Python interpreter once and caches it.
let pythonCache: string | null | undefined;

export function findPython(): string | null {
  if (pythonCache !== undefined) return pythonCache;
  const candidates: string[] = [];
  if (process.env.PYTHONIA_PYTHON) candidates.push(process.env.PYTHONIA_PYTHON);
  if (process.platform === "win32") candidates.push("python", "py", "python3");
  else candidates.push("python3", "python");
  for (const c of candidates) {
    try {
      const r = Bun.spawnSync([c, "--version"], { stdout: "pipe", stderr: "pipe" });
      if (r.exitCode === 0) {
        pythonCache = c;
        return c;
      }
    } catch { /* try next */ }
  }
  pythonCache = null;
  return null;
}

export function resetPythonCache(): void {
  pythonCache = undefined;
}
