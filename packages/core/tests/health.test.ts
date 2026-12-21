import { describe, expect, test } from "bun:test";
import { APP_NAME, IR_SCHEMA_VERSION, SUPPORTED_LANGUAGES, health } from "../src/health";

describe("core health", () => {
  test("identity and schema are stable", () => {
    expect(APP_NAME).toBe("Pythonia");
    expect(IR_SCHEMA_VERSION).toBe(1);
    expect(SUPPORTED_LANGUAGES).toEqual(["en", "fa"]);
  });
  test("health() reports ok", () => {
    const h = health();
    expect(h.ok).toBe(true);
    expect(h.schemaVersion).toBe(1);
  });
});
