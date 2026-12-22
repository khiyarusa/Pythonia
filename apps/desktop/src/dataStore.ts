// Local persistence for the Stage 26 visual data designer.
// Safely normalizes stored schema/seeds/migrations; corrupt entries fall back
// to a small starter schema instead of crashing the studio.

import {
  defaultSchema,
  parseBackup,
  validateSchema,
  validateSeeds,
  type DbSchema,
  type Migration,
  type SeedTable,
} from "../../../packages/core/src/data";

export interface DataDesignState {
  schema: DbSchema;
  seeds: SeedTable[];
  migrations: Migration[];
  /** Last schema applied to the project; used to compute the next migration. */
  appliedSchema?: DbSchema;
}

const KEY = "pythonia.data.v1";

type Store = Record<string, DataDesignState>;

function normalizeState(raw: any): DataDesignState | null {
  if (!raw || typeof raw !== "object") return null;
  const backup = parseBackup(JSON.stringify({
    format: "pythonia.data.backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    schema: raw.schema,
    seeds: Array.isArray(raw.seeds) ? raw.seeds : [],
  }));
  if (!backup.ok) return null;
  const schema = backup.backup.schema;
  const seeds = backup.backup.seeds;
  if (validateSchema(schema).length || validateSeeds(schema, seeds).length) return null;
  const migrations: Migration[] = Array.isArray(raw.migrations)
    ? raw.migrations
        .filter((m: any) => m && typeof m === "object" && typeof m.id === "string" && Array.isArray(m.sql))
        .slice(-30)
        .map((m: any) => ({
          id: m.id,
          name: typeof m.name === "string" ? m.name : "migration",
          from: m.from ?? schema,
          to: m.to ?? schema,
          steps: Array.isArray(m.steps) ? m.steps : [],
          sql: m.sql.filter((s: any) => typeof s === "string"),
          destructive: !!m.destructive,
        }))
    : [];
  let appliedSchema: DbSchema | undefined;
  if (raw.appliedSchema) {
    const applied = parseBackup(JSON.stringify({
      format: "pythonia.data.backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      schema: raw.appliedSchema,
      seeds: [],
    }));
    if (applied.ok) appliedSchema = applied.backup.schema;
  }
  return { schema, seeds, migrations, ...(appliedSchema ? { appliedSchema } : {}) };
}

function loadAll(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Store = {};
    for (const [id, entry] of Object.entries(parsed)) {
      const ok = normalizeState(entry);
      if (ok) out[id] = ok;
    }
    return out;
  } catch {
    return {};
  }
}

function saveAll(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch { /* storage full/unavailable */ }
}

export function loadDataDesign(projectId: string): DataDesignState | null {
  return loadAll()[projectId] ?? null;
}

export function saveDataDesign(projectId: string, state: DataDesignState): void {
  const store = loadAll();
  store[projectId] = state;
  saveAll(store);
}

export function clearDataDesign(projectId: string): void {
  const store = loadAll();
  delete store[projectId];
  saveAll(store);
}

export function freshDataDesign(name = "my_app"): DataDesignState {
  return { schema: defaultSchema(name), seeds: [], migrations: [] };
}
