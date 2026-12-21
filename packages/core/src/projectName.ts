export type NameErrorCode = "empty" | "too_long" | "bad_chars" | "duplicate";

export const MAX_NAME_LENGTH = 60;

export interface NameCheck {
  ok: boolean;
  code?: NameErrorCode;
  value: string;
}

/** Validates a human project name (Unicode and Persian are welcome). */
export function validateProjectName(input: string, existing: string[] = []): NameCheck {
  const value = input.trim().replace(/\s+/g, " ");
  if (value.length === 0) return { ok: false, code: "empty", value };
  if (value.length > MAX_NAME_LENGTH) return { ok: false, code: "too_long", value };
  // Forbidden on Windows/macOS/Linux file systems and control characters.
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(value) || value === "." || value === "..") {
    return { ok: false, code: "bad_chars", value };
  }
  const lower = value.toLowerCase();
  if (existing.some((n) => n.trim().toLowerCase() === lower)) {
    return { ok: false, code: "duplicate", value };
  }
  return { ok: true, value };
}

/** Suggests a safe folder name for exports (never empty). */
export function toSafeFolderName(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "pythonia-project";
}
