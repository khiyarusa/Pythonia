// Static audit helpers: secret scanning for CI and local checks.
export interface SecretFinding {
  kind: string;
  line: number;
  preview: string;
}

const SECRET_PATTERNS: Array<{ kind: string; re: RegExp }> = [
  { kind: "openai-key", re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/ },
  { kind: "telegram-bot-token", re: /\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/ },
  { kind: "github-token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { kind: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { kind: "aws-secret-key", re: /\baws_secret_access_key\s*[:=]\s*["']?[A-Za-z0-9/+=]{30,}["']?/i },
  { kind: "private-key-block", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  {
    kind: "generic-secret-assignment",
    re: /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)\b\s*[:=]\s*["'][^"']{12,}["']/i,
  },
];

const PLACEHOLDER_RE = /^(?:replace-me|changeme|your[-_].*|<.*>|x{4,}|todo|test|fake|dummy|""|'')$/i;

function isPlaceholder(line: string, matchText: string): boolean {
  const lower = line.toLowerCase();
  // Only explicit placeholder markers are safe; a real secret may contain
  // the word "example" inside its value.
  if (
    lower.includes("placeholder") ||
    lower.includes("replace-me") ||
    lower.includes("your_") ||
    lower.includes("your-") ||
    lower.includes("os.getenv") ||
    lower.includes("getenv(")
  ) {
    return true;
  }
  const valueMatch = matchText.match(/["']?([A-Za-z0-9/+=_.:-]+)["']?$/);
  if (valueMatch && PLACEHOLDER_RE.test(valueMatch[1].trim())) return true;
  return false;
}

/** Scans text line-by-line for common embedded secrets; ignores obvious placeholders. */
export function scanTextForSecrets(text: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > 4000) continue;
    for (const p of SECRET_PATTERNS) {
      const m = line.match(p.re);
      if (!m) continue;
      if (isPlaceholder(line, m[0])) continue;
      findings.push({ kind: p.kind, line: i + 1, preview: line.slice(0, 60).replace(m[0], "[redacted]") });
    }
  }
  return findings;
}
