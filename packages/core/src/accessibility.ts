// Accessibility helpers for Stage 27: colorblind-safe block palettes with
// WCAG contrast checks, dyslexia-friendly typography metadata and focus
// utilities. Pure TypeScript so UI, Blockly theming and tests share it.

export type PaletteId = "standard" | "deuteranopia" | "tritanopia";

export type PaletteFamily =
  | "structure" | "definitions" | "flow" | "data"
  | "text" | "io" | "advanced" | "raw";

export interface FamilyColours {
  main: string;
  ink: string;
}

export interface PaletteDefinition {
  id: PaletteId;
  name: { en: string; fa: string };
  hint: { en: string; fa: string };
  families: Record<PaletteFamily, FamilyColours>;
}

export const PALETTE_IDS: PaletteId[] = ["standard", "deuteranopia", "tritanopia"];

export const PALETTES: Record<PaletteId, PaletteDefinition> = {
  standard: {
    id: "standard",
    name: { en: "Classic pastels", fa: "رنگ‌های پاستلی کلاسیک" },
    hint: { en: "The default playful clay colours.", fa: "رنگ‌های شاد و پیش‌فرض خمیری." },
    families: {
      structure: { main: "#b9a7ff", ink: "#2c1f6b" },
      definitions: { main: "#7cc7ff", ink: "#0d3a5c" },
      flow: { main: "#ffb37c", ink: "#5c2a06" },
      data: { main: "#7fe0b0", ink: "#0b4a2c" },
      text: { main: "#ffd36e", ink: "#553c00" },
      io: { main: "#ff9fc7", ink: "#5e1235" },
      advanced: { main: "#b6b2ff", ink: "#272070" },
      raw: { main: "#c9ced8", ink: "#2a2f3a" },
    },
  },
  deuteranopia: {
    id: "deuteranopia",
    name: { en: "Red-green safe", fa: "امن برای کوررنگی سبز-قرمز" },
    hint: { en: "Blue, orange and yellow tones that stay distinct without red/green.", fa: "رنگ‌های آبی، نارنجی و زرد که بدون سبز/قرمز هم از هم جدا هستند." },
    families: {
      structure: { main: "#56b4e9", ink: "#04223a" },
      definitions: { main: "#0072b2", ink: "#ffffff" },
      flow: { main: "#e69f00", ink: "#2b1d00" },
      data: { main: "#68c7a8", ink: "#052a20" },
      text: { main: "#f0e442", ink: "#2b2600" },
      io: { main: "#cc79a7", ink: "#2a0b1c" },
      advanced: { main: "#9aa7ff", ink: "#101542" },
      raw: { main: "#b8bec8", ink: "#1d222b" },
    },
  },
  tritanopia: {
    id: "tritanopia",
    name: { en: "Blue-yellow safe", fa: "امن برای کوررنگی آبی-زرد" },
    hint: { en: "Warm reds, pinks and teal tones instead of blue/yellow pairs.", fa: "رنگ‌های قرمز گرم، صورتی و سبزآبی به‌جای جفت آبی/زرد." },
    families: {
      structure: { main: "#c9a7ff", ink: "#2a1258" },
      definitions: { main: "#f28e8e", ink: "#4a0d0d" },
      flow: { main: "#ff9e6d", ink: "#4a1c05" },
      data: { main: "#7fd6c2", ink: "#06332b" },
      text: { main: "#ffbe7a", ink: "#422100" },
      io: { main: "#f5a3d0", ink: "#4a1035" },
      advanced: { main: "#d7b8ff", ink: "#2c1258" },
      raw: { main: "#c8c1bd", ink: "#2a2422" },
    },
  },
};

export function paletteFamilyColours(palette: PaletteId): Record<PaletteFamily, FamilyColours> {
  return (PALETTES[palette] ?? PALETTES.standard).families;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const lin = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface PaletteContrastIssue {
  palette: PaletteId;
  family: PaletteFamily;
  ratio: number;
}

/** Audits every palette family pair against WCAG AA (4.5:1 normal text). */
export function auditPalettes(minRatio = 4.5): PaletteContrastIssue[] {
  const issues: PaletteContrastIssue[] = [];
  for (const palette of PALETTE_IDS) {
    for (const [family, colours] of Object.entries(PALETTES[palette].families) as Array<[PaletteFamily, FamilyColours]>) {
      const ratio = contrastRatio(colours.main, colours.ink);
      if (ratio < minRatio) issues.push({ palette, family, ratio: Math.round(ratio * 100) / 100 });
    }
  }
  return issues;
}

/** Blockly style groups mapped to palette families for colorblind-safe themes. */
export const BLOCKLY_STYLE_FAMILY: Record<string, PaletteFamily> = {
  data: "data",
  oop: "definitions",
  definitions: "definitions",
  modules: "structure",
  structure: "structure",
  testing: "advanced",
  advanced: "advanced",
  text: "text",
  flow: "flow",
  io: "io",
  raw: "raw",
  packs: "flow",
};

export function blocklyStyleColours(palette: PaletteId): Record<string, { primary: string; secondary: string; tertiary: string }> {
  const fam = paletteFamilyColours(palette);
  const out: Record<string, { primary: string; secondary: string; tertiary: string }> = {};
  for (const [style, family] of Object.entries(BLOCKLY_STYLE_FAMILY)) {
    const c = fam[family];
    out[style] = { primary: c.main, secondary: c.main, tertiary: c.ink };
  }
  return out;
}

/** CSS font stack used when the dyslexia-friendly option is enabled. */
export const DYSLEXIA_FONT_STACK =
  '"Atkinson Hyperlegible", "OpenDyslexic", "Lexend", "Verdana", "Tahoma", "Segoe UI", sans-serif';
