/**
 * Pythonia core constants shared by CLI, UI and tests.
 */
export const APP_NAME = "Pythonia";
export const APP_VERSION = "4.0.0";
export const IR_SCHEMA_VERSION = 1;
export const SUPPORTED_LANGUAGES = ["en", "fa"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export function health() {
  return {
    app: APP_NAME,
    version: APP_VERSION,
    schemaVersion: IR_SCHEMA_VERSION,
    ok: true,
  };
}
