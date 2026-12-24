// Stage 75 (v7): text truncation + wrapping policy helpers (docs/121 §4,
// docs/123 fix policy). No DOM reads; pure Unicode-safe functions.

export type WrapKind = "prose" | "code" | "path" | "hash" | "url" | "chip";

export interface WrapPolicy {
  overflowWrap: "break-word" | "anywhere" | "normal";
  wordBreak: "normal" | "break-all";
  whiteSpace: "normal" | "nowrap";
  textOverflow?: "ellipsis";
  minInlineSize?: string;
}

// Contract: wrapPolicy(kind)
// requires: kind one of prose|code|path|hash|url|chip (unknown -> prose).
// ensures:  prose -> break-word + normal word-break (never anywhere/break-all);
//           code/path/hash/url -> anywhere allowed only with a documented
//           min-inline-size floor (12ch) so chunks wrap, never letters in a
//           sliver; chip -> nowrap + ellipsis.
export function wrapPolicy(kind: WrapKind): WrapPolicy {
  switch (kind) {
    case "code":
    case "path":
    case "hash":
    case "url":
      return { overflowWrap: "anywhere", wordBreak: "normal", whiteSpace: "normal", minInlineSize: "12ch" };
    case "chip":
      return { overflowWrap: "normal", wordBreak: "normal", whiteSpace: "nowrap", textOverflow: "ellipsis" };
    case "prose":
    default:
      return { overflowWrap: "break-word", wordBreak: "normal", whiteSpace: "normal" };
  }
}

function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function graphemes(text: string): string[] {
  try {
    const Seg = (Intl as any).Segmenter;
    if (Seg) {
      const seg = new Seg("und", { granularity: "grapheme" });
      return [...seg.segment(text)].map((s: any) => s.segment);
    }
  } catch { /* fall through */ }
  const out: string[] = [];
  for (const ch of Array.from(text)) out.push(ch);
  return out;
}

// Contract: truncateForChip(text, maxChars)
// requires: text any string (including lone surrogates/bidi/emoji/ZWNJ/10k);
//           maxChars finite number (negative/NaN -> 0).
// ensures:  never throws; result.length <= maxChars + 1 (ellipsis);
//           no lone surrogate in output; grapheme clusters are not split;
//           ZWNJ-joined Persian clusters are not split mid-join;
//           idempotent: truncateForChip(truncateForChip(x, n), n) equals itself.
export function truncateForChip(text: string, maxChars: number): string {
  const raw = typeof text === "string" ? text : String(text ?? "");
  if (hasLoneSurrogate(raw)) {
    // Repair lone surrogates to replacement chars so output is always valid.
    const fixed = raw.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
    return truncateForChip(fixed, maxChars);
  }
  const max = typeof maxChars === "number" && Number.isFinite(maxChars) ? Math.max(0, Math.floor(maxChars)) : 0;
  if (raw.length <= max) return raw;
  if (raw.endsWith("…") && raw.length <= max + 1) return raw;
  const clusters = graphemes(raw);
  // Merge ZWNJ-joined clusters so a Persian join is never split mid-word.
  const groups: string[] = [];
  for (let i = 0; i < clusters.length; i++) {
    let g = clusters[i];
    while ((g.endsWith("\u200c") || g === "\u200c") && i + 1 < clusters.length) {
      g += clusters[++i];
    }
    // Also attach a leading ZWNJ to the previous group.
    if (g.startsWith("\u200c") && groups.length) groups[groups.length - 1] += g;
    else groups.push(g);
  }
  let out = "";
  for (const g of groups) {
    if (out.length + g.length > max) break;
    out += g;
  }
  // Trim trailing ZWNJ/combining leftovers (should not happen due grouping).
  out = out.replace(/\u200c+$/g, "").trimEnd();
  const res = out + "…";
  if (res.length > max + 1) return "…".slice(0, max + 1);
  return hasLoneSurrogate(res) ? res.replace(/[\uD800-\uDFFF]/g, "") : res;
}
