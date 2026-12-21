import { describe, expect, test } from "bun:test";
import { toSafeFolderName, validateProjectName } from "../src/projectName";

describe("project name validation", () => {
  test("accepts English, Persian and emoji-free Unicode names", () => {
    expect(validateProjectName("My First App").ok).toBe(true);
    expect(validateProjectName("پروژه اول من").ok).toBe(true);
    expect(validateProjectName("  spaced   out  ")).toEqual({ ok: true, value: "spaced out" });
  });
  test("rejects empty and whitespace-only names", () => {
    expect(validateProjectName("").code).toBe("empty");
    expect(validateProjectName("   ").code).toBe("empty");
  });
  test("rejects names that break file systems", () => {
    for (const bad of ["a/b", "a\\b", "a:b", "what?", "a*b", "a<b", "a\u0000b"]) {
      expect(validateProjectName(bad).code).toBe("bad_chars");
    }
    expect(validateProjectName("..").code).toBe("bad_chars");
  });
  test("rejects overly long names", () => {
    expect(validateProjectName("a".repeat(61)).code).toBe("too_long");
    expect(validateProjectName("a".repeat(60)).ok).toBe(true);
  });
  test("rejects duplicate names case-insensitively", () => {
    expect(validateProjectName("Hello", ["hello"]).code).toBe("duplicate");
    expect(validateProjectName("Hello", ["Other"]).ok).toBe(true);
  });
  test("safe folder names keep Unicode and never go empty", () => {
    expect(toSafeFolderName("سلام دنیا")).toBe("سلام-دنیا");
    expect(toSafeFolderName("My App!!")).toBe("my-app");
    expect(toSafeFolderName("///")).toBe("pythonia-project");
  });
});
