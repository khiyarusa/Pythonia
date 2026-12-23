// Stage 45: one-click customize wizard core — name/title/theme/token with
// secrets kept out of the block project (local .env only).
import { instantiateTemplate } from "./templates";
import { validateProject } from "./validator";
import type { Expr, ProjectIR, Stmt } from "./ir";

export const THEMES = ["sunset", "ocean", "forest", "dark", "light"] as const;
export type ThemeId = (typeof THEMES)[number];

export const TITLE_VARIABLES = ["SITE_TITLE", "HEADLINE", "GAME_TITLE", "DASHBOARD_TITLE", "BOT_NAME", "TITLE"] as const;

export interface CustomizeOptions {
  name?: string;
  title?: string;
  headline?: string;
  theme?: string;
  token?: string;
}

export interface CustomizeResult {
  ok: boolean;
  project?: ProjectIR;
  error?: "unknown_template" | "bad_theme" | "bad_token" | "invalid_project";
  message?: string;
  envKey?: string;
  envValueLocal?: string; // never persisted in the project IR
  envExample?: string;
}

export function validateTheme(theme: unknown): ThemeId {
  const t = String(theme ?? "").trim().toLowerCase();
  return (THEMES as readonly string[]).includes(t) ? (t as ThemeId) : "sunset";
}

/** Bot tokens look like 123456789:AbCdEf... — never allow spaces/newlines. */
export function validateBotToken(token: string): { ok: boolean; message?: string } {
  const v = token.trim();
  if (!v) return { ok: true };
  if (v.length < 10 || v.length > 256) return { ok: false, message: "Token length looks wrong." };
  if (/\s/.test(v)) return { ok: false, message: "Token must not contain spaces or new lines." };
  if (!/^[A-Za-z0-9:_-]+$/.test(v)) return { ok: false, message: "Token has unexpected symbols." };
  return { ok: true };
}

function isStrConst(e: Expr | undefined): e is Extract<Expr, { kind: "const" }> {
  return !!e && e.kind === "const" && e.ctype === "str";
}

function customizeStmts(stmts: Stmt[], title: string | undefined, headline: string | undefined, theme: ThemeId): void {
  for (const st of stmts) {
    if (st.kind === "assign" && st.targets.length === 1 && st.targets[0].kind === "name" && isStrConst(st.value)) {
      const target = st.targets[0].name;
      if ((title || headline) && TITLE_VARIABLES.includes(target as any) && target !== "HEADLINE" && title) {
        st.value = { ...st.value, value: title };
      } else if (headline && target === "HEADLINE") {
        st.value = { ...st.value, value: headline };
      } else if (target === "THEME") {
        st.value = { ...st.value, value: theme };
      }
    }
    const anySt = st as any;
    if (Array.isArray(anySt.body)) customizeStmts(anySt.body, title, headline, theme);
    if (Array.isArray(anySt.orelse)) customizeStmts(anySt.orelse, title, headline, theme);
    if (Array.isArray(anySt.handlers)) for (const h of anySt.handlers) customizeStmts(h.body ?? [], title, headline, theme);
    if (Array.isArray(anySt.cases)) for (const c of anySt.cases) customizeStmts(c.body ?? [], title, headline, theme);
    if (Array.isArray(anySt.finalbody)) customizeStmts(anySt.finalbody, title, headline, theme);
  }
}

function customizeTree(nodes: any[], title: string | undefined, headline: string | undefined, theme: ThemeId): void {
  for (const n of nodes) {
    if (n.kind === "file") customizeStmts(n.body, title, headline, theme);
    else customizeTree(n.children, title, headline, theme);
  }
}

export function customizeProject(templateId: string, options: CustomizeOptions = {}, now = new Date().toISOString()): CustomizeResult {
  const base = instantiateTemplate(templateId, options.name?.trim() || undefined, now);
  if (!base) return { ok: false, error: "unknown_template", message: "That template does not exist." };
  if (options.theme && !(THEMES as readonly string[]).includes(options.theme)) return { ok: false, error: "bad_theme", message: "Pick one of the ready themes." };
  const theme = validateTheme(options.theme);
  const tokenCheck = validateBotToken(options.token ?? "");
  if (!tokenCheck.ok) return { ok: false, error: "bad_token", message: tokenCheck.message };

  // Never mutate shared template data: instantiate gives fresh nodes; still clone defensively.
  const project: ProjectIR = JSON.parse(JSON.stringify(base));
  const title = options.title?.trim().slice(0, 80);
  const headline = options.headline?.trim().slice(0, 120);
  if (title || headline || theme) customizeTree(project.tree, title, headline, theme);
  if (options.name?.trim()) project.name = options.name.trim().slice(0, 60);

  const isBot = templateId.includes("telegram") || templateId.includes("bot");
  let envKey: string | undefined;
  let envValueLocal: string | undefined;
  let envExample: string | undefined;
  if (isBot) {
    envKey = "TELEGRAM_BOT_TOKEN";
    envValueLocal = options.token?.trim() || undefined;
    envExample = "TELEGRAM_BOT_TOKEN=your-bot-token-here";
    const env = new Set(project.settings.env ?? []);
    env.add(envKey);
    project.settings = { ...project.settings, env: [...env] };
  }

  // Secrets must never land in project files or the IR serialization.
  const serialized = JSON.stringify(project);
  if (options.token && serialized.includes(options.token.trim())) {
    return { ok: false, error: "bad_token", message: "Token was blocked because secrets never go into project blocks." };
  }
  const diags = validateProject(project).filter((d) => d.severity === "error");
  if (diags.length) return { ok: false, error: "invalid_project", message: diags[0].code };
  return { ok: true, project, envKey, envValueLocal, envExample };
}

export function templateTitle(project: ProjectIR): string {
  let found = "";
  const walk = (stmts: Stmt[]) => {
    for (const st of stmts) {
      if (st.kind === "assign" && st.targets[0]?.kind === "name" && TITLE_VARIABLES.includes(st.targets[0].name as any) && isStrConst(st.value)) {
        found = found || String(st.value.value);
      }
      const anySt = st as any;
      if (Array.isArray(anySt.body)) walk(anySt.body);
      if (Array.isArray(anySt.orelse)) walk(anySt.orelse);
    }
  };
  const walkTree = (nodes: any[]) => {
    for (const n of nodes) {
      if (n.kind === "file") walk(n.body);
      else walkTree(n.children);
    }
  };
  walkTree(project.tree);
  return found;
}
