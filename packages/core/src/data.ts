// Visual database designer core: schema model, validation, SQL generation for
// SQLite and PostgreSQL, migrations, seed data, runnable Python export, and
// backup/restore. Pure TypeScript so the UI and headless tests share it.

import { newId, type FileNode, type FolderNode, type ProjectIR, type Stmt } from "./ir";

export type DbEngine = "sqlite" | "postgres";

export const SQLITE_TYPES = ["INTEGER", "REAL", "TEXT", "BLOB", "NUMERIC"] as const;
export const POSTGRES_TYPES = [
  "INTEGER", "BIGINT", "SERIAL", "REAL", "DOUBLE PRECISION", "NUMERIC",
  "TEXT", "VARCHAR(255)", "BOOLEAN", "TIMESTAMP", "DATE", "JSONB", "UUID",
] as const;

export interface DbColumn {
  id: string;
  name: string;
  type: string;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  notNull?: boolean;
  unique?: boolean;
  defaultValue?: string;
  references?: { table: string; column: string };
}

export interface DbTable {
  id: string;
  name: string;
  columns: DbColumn[];
}

export interface DbSchema {
  version: 1;
  name: string;
  engine: DbEngine;
  tables: DbTable[];
}

export interface SeedTable {
  tableId: string;
  rows: Array<Record<string, string>>;
}

export interface SchemaIssue {
  code: string;
  tableId?: string;
  columnId?: string;
  message: { en: string; fa: string };
}

const RESERVED_SQL = new Set([
  "select", "from", "where", "table", "order", "group", "by", "insert", "update", "delete",
  "create", "drop", "alter", "index", "primary", "key", "foreign", "references", "null", "not",
  "default", "unique", "check", "constraint", "join", "on", "as", "and", "or", "user", "values",
]);
const SQL_IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function defaultSchema(name = "my_app", engine: DbEngine = "sqlite"): DbSchema {
  return {
    version: 1,
    name,
    engine,
    tables: [
      {
        id: newId("tbl"),
        name: "tasks",
        columns: [
          { id: newId("col"), name: "id", type: "INTEGER", primaryKey: true, autoIncrement: true, notNull: true },
          { id: newId("col"), name: "title", type: "TEXT", notNull: true },
          { id: newId("col"), name: "done", type: "INTEGER", defaultValue: "0" },
          { id: newId("col"), name: "created_at", type: "TEXT", defaultValue: "CURRENT_TIMESTAMP" },
        ],
      },
    ],
  };
}

export function typesFor(engine: DbEngine): readonly string[] {
  return engine === "postgres" ? POSTGRES_TYPES : SQLITE_TYPES;
}

export function quoteIdent(name: string): string {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

function quoteLiteral(value: string): string {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function isValidDefault(raw: string): boolean {
  const v = raw.trim();
  if (!v) return true;
  if (/^-?\d+(\.\d+)?$/.test(v)) return true;
  if (/^(true|false|null)$/i.test(v)) return true;
  if (/^current_timestamp$/i.test(v)) return true;
  if (/^'([^'\\]|'')*'$/.test(v)) return true;
  return false;
}

/** Validates names, duplicates, references, defaults and engine/types. */
export function validateSchema(schema: DbSchema): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const push = (code: string, en: string, fa: string, tableId?: string, columnId?: string) =>
    issues.push({ code, tableId, columnId, message: { en, fa } });
  if (!schema || typeof schema !== "object") {
    push("invalid_schema", "The database design is missing.", "طرح پایگاه داده وجود ندارد.");
    return issues;
  }
  if (!schema.name || !SQL_IDENT.test(schema.name) || RESERVED_SQL.has(schema.name.toLowerCase())) {
    push("bad_db_name", "Give the database a simple English name using letters, numbers and underscores (not a reserved SQL word).", "برای پایگاه داده یک نام ساده انگلیسی با حرف، عدد و زیرخط بگذار (نه یک کلمه رزروشده SQL).");
  }
  if (schema.engine !== "sqlite" && schema.engine !== "postgres") {
    push("bad_engine", "Choose SQLite or PostgreSQL.", "SQLite یا PostgreSQL را انتخاب کن.");
  }
  const allowed = new Set<string>(typesFor(schema.engine));
  const tableNames = new Set<string>();
  const tableByName = new Map<string, DbTable>();
  if (!Array.isArray(schema.tables) || schema.tables.length === 0) {
    push("no_tables", "Add at least one table to your database.", "حداقل یک جدول به پایگاه داده اضافه کن.");
    return issues;
  }
  for (const t of schema.tables) {
    if (!t || typeof t !== "object") continue;
    const tname = String(t.name ?? "");
    if (!SQL_IDENT.test(tname)) {
      push("bad_table_name", `Table name "${tname}" must use letters, numbers and underscores and can't start with a number.`, `نام جدول «${tname}» باید فقط حرف، عدد و زیرخط داشته باشد و با عدد شروع نشود.`, t.id);
    } else if (RESERVED_SQL.has(tname.toLowerCase())) {
      push("reserved_table_name", `"${tname}" is reserved by SQL. Pick another table name.`, `«${tname}» در SQL رزرو شده است. نام دیگری برای جدول انتخاب کن.`, t.id);
    } else if (tableNames.has(tname.toLowerCase())) {
      push("duplicate_table", `There is already a table named "${tname}".`, `جدولی با نام «${tname}» از قبل وجود دارد.`, t.id);
    } else {
      tableNames.add(tname.toLowerCase());
    }
    tableByName.set(tname.toLowerCase(), t);
    if (!Array.isArray(t.columns) || t.columns.length === 0) {
      push("table_no_columns", `Table "${tname}" needs at least one column.`, `جدول «${tname}» حداقل به یک ستون نیاز دارد.`, t.id);
      continue;
    }
    const colNames = new Set<string>();
    let pkCount = 0;
    for (const c of t.columns) {
      if (!c || typeof c !== "object") continue;
      const cname = String(c.name ?? "");
      if (!SQL_IDENT.test(cname)) {
        push("bad_column_name", `Column name "${cname}" must use letters, numbers and underscores and can't start with a number.`, `نام ستون «${cname}» باید فقط حرف، عدد و زیرخط داشته باشد و با عدد شروع نشود.`, t.id, c.id);
      } else if (RESERVED_SQL.has(cname.toLowerCase())) {
        push("reserved_column_name", `"${cname}" is reserved by SQL. Pick another column name.`, `«${cname}» در SQL رزرو شده است. نام دیگری برای ستون انتخاب کن.`, t.id, c.id);
      } else if (colNames.has(cname.toLowerCase())) {
        push("duplicate_column", `Column "${cname}" appears twice in "${tname}".`, `ستون «${cname}» دو بار در «${tname}» آمده است.`, t.id, c.id);
      } else {
        colNames.add(cname.toLowerCase());
      }
      if (!allowed.has(String(c.type).toUpperCase())) {
        push("bad_type", `Column "${cname}" has type "${c.type}" which is not available for ${schema.engine}.`, `نوع ستون «${cname}» یعنی «${c.type}» برای ${schema.engine} در دسترس نیست.`, t.id, c.id);
      }
      if (c.primaryKey) pkCount += 1;
      if (c.autoIncrement && schema.engine === "sqlite" && String(c.type).toUpperCase() !== "INTEGER") {
        push("autoinc_not_integer", `Auto-increment column "${cname}" must be INTEGER in SQLite.`, `ستون خودافزا «${cname}» در SQLite باید INTEGER باشد.`, t.id, c.id);
      }
      if (c.defaultValue !== undefined && c.defaultValue !== "" && !isValidDefault(c.defaultValue)) {
        push("bad_default", `Default for "${cname}" must be a number, quoted text, NULL, true/false or CURRENT_TIMESTAMP.`, `مقدار پیش‌فرض «${cname}» باید عدد، متن داخل کوتیشن، NULL، true/false یا CURRENT_TIMESTAMP باشد.`, t.id, c.id);
      }
    }
    if (pkCount > 1) {
      push("multiple_primary_keys", `Table "${tname}" has more than one primary key column. A single primary key is supported.`, `جدول «${tname}» بیش از یک ستون کلید اصلی دارد. در حال حاضر یک کلید اصلی پشتیبانی می‌شود.`, t.id);
    }
  }
  for (const t of schema.tables) {
    if (!Array.isArray(t?.columns)) continue;
    for (const c of t.columns) {
      if (!c?.references) continue;
      const refTable = tableByName.get(String(c.references.table).toLowerCase());
      if (!refTable) {
        push("bad_reference_table", `Column "${c.name}" points to missing table "${c.references.table}".`, `ستون «${c.name}» به جدول ناموجود «${c.references.table}» اشاره می‌کند.`, t.id, c.id);
      } else if (!refTable.columns.some((rc) => rc.name.toLowerCase() === String(c.references!.column).toLowerCase())) {
        push("bad_reference_column", `Column "${c.name}" points to missing column "${c.references.table}.${c.references.column}".`, `ستون «${c.name}» به ستون ناموجود «${c.references.table}.${c.references.column}» اشاره می‌کند.`, t.id, c.id);
      }
    }
  }
  return issues;
}

export function columnSql(c: DbColumn, engine: DbEngine, forAlter = false): string {
  let type = String(c.type || "TEXT").toUpperCase();
  if (c.autoIncrement) {
    if (engine === "postgres") type = type === "BIGINT" ? "BIGSERIAL" : "SERIAL";
    else type = "INTEGER";
  }
  const parts = [quoteIdent(c.name), type];
  if (!forAlter) {
    if (c.primaryKey) parts.push("PRIMARY KEY");
    if (c.autoIncrement && engine === "sqlite") parts.push("AUTOINCREMENT");
    if (c.notNull && !c.primaryKey) parts.push("NOT NULL");
    if (c.unique && !c.primaryKey) parts.push("UNIQUE");
    if (c.defaultValue !== undefined && c.defaultValue !== "") parts.push(`DEFAULT ${c.defaultValue}`);
    if (c.references) {
      parts.push(`REFERENCES ${quoteIdent(c.references.table)}(${quoteIdent(c.references.column)})`);
    }
  }
  return parts.join(" ");
}

export function createTableSql(table: DbTable, engine: DbEngine): string {
  const cols = table.columns.map((c) => "  " + columnSql(c, engine)).join(",\n");
  return `CREATE TABLE IF NOT EXISTS ${quoteIdent(table.name)} (\n${cols}\n);`;
}

export function generateSchemaSql(schema: DbSchema): string {
  const header = `-- Pythonia database schema: ${schema.name} (${schema.engine})\n-- Generated by the visual data designer.`;
  if (!schema.tables.length) return header + "\n";
  return [header, ...schema.tables.map((t) => createTableSql(t, schema.engine))].join("\n\n") + "\n";
}

// ---------- migrations ----------

export interface MigrationStep {
  op: "create_table" | "drop_table" | "rename_table" | "add_column" | "drop_column" | "rename_column" | "alter_column" | "rebuild_table";
  table: string;
  sql: string;
}

export interface Migration {
  id: string;
  name: string;
  from: DbSchema;
  to: DbSchema;
  steps: MigrationStep[];
  sql: string[];
  destructive: boolean;
}

function colEqual(a: DbColumn, b: DbColumn): boolean {
  return (
    a.name === b.name && a.type.toUpperCase() === b.type.toUpperCase() &&
    !!a.primaryKey === !!b.primaryKey && !!a.autoIncrement === !!b.autoIncrement &&
    !!a.notNull === !!b.notNull && !!a.unique === !!b.unique &&
    (a.defaultValue ?? "") === (b.defaultValue ?? "") &&
    JSON.stringify(a.references ?? null) === JSON.stringify(b.references ?? null)
  );
}

/** Computes SQL migration steps from an older schema to a newer one. */
export function diffSchema(prev: DbSchema, next: DbSchema, name = "auto_migration"): Migration {
  const steps: MigrationStep[] = [];
  const engine = next.engine;
  const prevTables = new Map(prev.tables.map((t) => [t.id, t]));
  const usedPrev = new Set<string>();

  for (const nt of next.tables) {
    const pt = prevTables.get(nt.id);
    if (!pt) {
      steps.push({ op: "create_table", table: nt.name, sql: createTableSql(nt, engine) });
      continue;
    }
    usedPrev.add(pt.id);
    if (pt.name !== nt.name) {
      steps.push({ op: "rename_table", table: nt.name, sql: `ALTER TABLE ${quoteIdent(pt.name)} RENAME TO ${quoteIdent(nt.name)};` });
    }
    const prevCols = new Map(pt.columns.map((c) => [c.id, c]));
    const nextColIds = new Set(nt.columns.map((c) => c.id));
    const removed: DbColumn[] = [];
    const added: DbColumn[] = [];
    const changed: DbColumn[] = [];
    const renamed: Array<{ from: DbColumn; to: DbColumn }> = [];
    for (const pc of pt.columns) {
      if (!nextColIds.has(pc.id)) { removed.push(pc); continue; }
      const nc = nt.columns.find((c) => c.id === pc.id)!;
      if (pc.name !== nc.name) renamed.push({ from: pc, to: nc });
      if (!colEqual(pc, nc)) changed.push(nc);
    }
    for (const nc of nt.columns) if (!prevCols.has(nc.id)) added.push(nc);

    const needRebuild = engine === "sqlite" && (removed.length > 0 || changed.length > 0);
    if (needRebuild) {
      // SQLite cannot alter/drop columns portably: rebuild the table in place.
      const temp = `__new_${nt.name}`;
      const copyCols: string[] = [];
      const selectCols: string[] = [];
      for (const nc of nt.columns) {
        const pc = prevCols.get(nc.id);
        if (!pc) continue;
        copyCols.push(quoteIdent(nc.name));
        selectCols.push(quoteIdent(pc.name));
      }
      const sqlParts = [
        `CREATE TABLE ${quoteIdent(temp)} (\n${nt.columns.map((c) => "  " + columnSql(c, "sqlite")).join(",\n")}\n);`,
      ];
      if (copyCols.length > 0) {
        sqlParts.push(`INSERT INTO ${quoteIdent(temp)} (${copyCols.join(", ")}) SELECT ${selectCols.join(", ")} FROM ${quoteIdent(nt.name)};`);
      }
      sqlParts.push(`DROP TABLE ${quoteIdent(nt.name)};`);
      sqlParts.push(`ALTER TABLE ${quoteIdent(temp)} RENAME TO ${quoteIdent(nt.name)};`);
      steps.push({ op: "rebuild_table", table: nt.name, sql: sqlParts.join("\n") });
    } else {
      for (const r of renamed) {
        steps.push({ op: "rename_column", table: nt.name, sql: `ALTER TABLE ${quoteIdent(nt.name)} RENAME COLUMN ${quoteIdent(r.from.name)} TO ${quoteIdent(r.to.name)};` });
      }
      for (const nc of added) {
        steps.push({ op: "add_column", table: nt.name, sql: `ALTER TABLE ${quoteIdent(nt.name)} ADD COLUMN ${columnSql(nc, engine, true)};` });
      }
      for (const pc of removed) {
        steps.push({ op: "drop_column", table: nt.name, sql: `ALTER TABLE ${quoteIdent(nt.name)} DROP COLUMN ${quoteIdent(pc.name)};` });
      }
      if (engine === "postgres") {
        for (const nc of changed) {
          const pq = quoteIdent(nt.name);
          if (nc.defaultValue !== undefined && nc.defaultValue !== "") {
            steps.push({ op: "alter_column", table: nt.name, sql: `ALTER TABLE ${pq} ALTER COLUMN ${quoteIdent(nc.name)} SET DEFAULT ${nc.defaultValue};` });
          }
          steps.push({ op: "alter_column", table: nt.name, sql: `ALTER TABLE ${pq} ALTER COLUMN ${quoteIdent(nc.name)} TYPE ${String(nc.type).toUpperCase()};` });
          steps.push({ op: "alter_column", table: nt.name, sql: `ALTER TABLE ${pq} ALTER COLUMN ${quoteIdent(nc.name)} ${nc.notNull ? "SET" : "DROP"} NOT NULL;` });
        }
      }
    }
  }
  for (const pt of prev.tables) {
    if (!usedPrev.has(pt.id) && !next.tables.some((t) => t.id === pt.id)) {
      steps.push({ op: "drop_table", table: pt.name, sql: `DROP TABLE IF EXISTS ${quoteIdent(pt.name)};` });
    }
  }
  const destructive = steps.some((s) => s.op === "drop_table" || s.op === "drop_column" || s.op === "rebuild_table");
  return {
    id: newId("mig"),
    name,
    from: prev,
    to: next,
    steps,
    sql: steps.map((s) => s.sql),
    destructive,
  };
}

export function migrationScript(migration: Migration): string {
  const header = `-- Migration: ${migration.name}\n-- ${migration.destructive ? "WARNING: destructive changes" : "Safe changes"}`;
  if (!migration.steps.length) return header + "\n-- No changes.\n";
  return header + "\n\n" + migration.steps.map((s) => s.sql).join("\n") + "\n";
}

// ---------- seeds ----------

export function seedValueSql(raw: string, column: DbColumn, engine: DbEngine): string {
  const v = raw ?? "";
  const t = String(column.type).toUpperCase();
  if (v === "" || v.toLowerCase() === "null") {
    return (column.notNull && column.defaultValue === undefined) ? "''" : "NULL";
  }
  if (t === "INTEGER" || t === "BIGINT" || t === "SERIAL" || t === "NUMERIC" || t === "REAL" || t === "DOUBLE PRECISION") {
    if (/^-?\d+(\.\d+)?$/.test(v.trim())) return v.trim();
    return quoteLiteral(v);
  }
  if (t === "BOOLEAN") {
    if (engine === "sqlite") return /^(1|true|yes)$/i.test(v.trim()) ? "1" : "0";
    return /^(1|true|yes)$/i.test(v.trim()) ? "TRUE" : "FALSE";
  }
  if (t === "JSONB") {
    return quoteLiteral(v) + "::jsonb";
  }
  return quoteLiteral(v);
}

export function validateSeeds(schema: DbSchema, seeds: SeedTable[]): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const tables = new Map(schema.tables.map((t) => [t.id, t]));
  for (const st of seeds) {
    const table = tables.get(st.tableId);
    if (!table) {
      issues.push({ code: "seed_missing_table", tableId: st.tableId, message: { en: "Seed rows point to a table that no longer exists.", fa: "ردیف‌های نمونه به جدولی اشاره می‌کنند که دیگر وجود ندارد." } });
      continue;
    }
    const cols = new Set(table.columns.map((c) => c.name));
    for (const row of st.rows) {
      for (const key of Object.keys(row)) {
        if (!cols.has(key)) {
          issues.push({ code: "seed_missing_column", tableId: table.id, message: { en: `Seed value uses missing column "${key}" in "${table.name}".`, fa: `مقدار نمونه از ستون ناموجود «${key}» در «${table.name}» استفاده می‌کند.` } });
        }
      }
    }
  }
  return issues;
}

export function generateSeedSql(schema: DbSchema, seeds: SeedTable[]): string {
  const out: string[] = [`-- Seed data for ${schema.name}`];
  for (const st of seeds) {
    const table = schema.tables.find((t) => t.id === st.tableId);
    if (!table || !st.rows.length) continue;
    for (const row of st.rows) {
      const names = table.columns.map((c) => c.name).filter((n) => row[n] !== undefined && row[n] !== "");
      if (!names.length) continue;
      const vals = names.map((n) => seedValueSql(row[n], table.columns.find((c) => c.name === n)!, schema.engine));
      out.push(`INSERT INTO ${quoteIdent(table.name)} (${names.map(quoteIdent).join(", ")}) VALUES (${vals.join(", ")});`);
    }
  }
  return out.join("\n") + "\n";
}

// ---------- backup / restore ----------

export interface DataBackup {
  format: "pythonia.data.backup";
  version: 1;
  exportedAt: string;
  schema: DbSchema;
  seeds: SeedTable[];
}

export type ParseBackupResult =
  | { ok: true; backup: DataBackup }
  | { ok: false; error: string };

const MAX_BACKUP_BYTES = 2_000_000;

export function createBackup(schema: DbSchema, seeds: SeedTable[], now = new Date().toISOString()): DataBackup {
  return {
    format: "pythonia.data.backup",
    version: 1,
    exportedAt: now,
    schema: structuredClone(schema),
    seeds: structuredClone(seeds),
  };
}

export function serializeBackup(backup: DataBackup): string {
  return JSON.stringify(backup, null, 2);
}

export function parseBackup(input: string | unknown): ParseBackupResult {
  let value: unknown = input;
  if (typeof input === "string") {
    if (input.length > MAX_BACKUP_BYTES) return { ok: false, error: "too_large" };
    try { value = JSON.parse(input); } catch { return { ok: false, error: "bad_json" }; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "not_object" };
  const v = value as any;
  if (v.format !== "pythonia.data.backup") return { ok: false, error: "bad_format" };
  if (v.version !== 1) return { ok: false, error: "bad_version" };
  const schema = v.schema;
  if (!schema || typeof schema !== "object" || (schema.engine !== "sqlite" && schema.engine !== "postgres") || !Array.isArray(schema.tables)) {
    return { ok: false, error: "bad_schema" };
  }
  const s: DbSchema = {
    version: 1,
    name: typeof schema.name === "string" ? schema.name : "my_app",
    engine: schema.engine,
    tables: schema.tables.map((t: any) => ({
      id: typeof t?.id === "string" ? t.id : newId("tbl"),
      name: typeof t?.name === "string" ? t.name : "",
      columns: Array.isArray(t?.columns) ? t.columns.map((c: any) => ({
        id: typeof c?.id === "string" ? c.id : newId("col"),
        name: typeof c?.name === "string" ? c.name : "",
        type: typeof c?.type === "string" ? c.type : "TEXT",
        ...(c?.primaryKey ? { primaryKey: true } : {}),
        ...(c?.autoIncrement ? { autoIncrement: true } : {}),
        ...(c?.notNull ? { notNull: true } : {}),
        ...(c?.unique ? { unique: true } : {}),
        ...(typeof c?.defaultValue === "string" && c.defaultValue ? { defaultValue: c.defaultValue } : {}),
        ...(c?.references && typeof c.references.table === "string" && typeof c.references.column === "string"
          ? { references: { table: c.references.table, column: c.references.column } }
          : {}),
      })) : [],
    })),
  };
  const issues = validateSchema(s);
  if (issues.length > 0) {
    return { ok: false, error: "invalid_schema:" + issues[0].code };
  }
  const seeds: SeedTable[] = Array.isArray(v.seeds)
    ? v.seeds
        .filter((st: any) => st && typeof st.tableId === "string" && Array.isArray(st.rows))
        .map((st: any) => ({
          tableId: st.tableId,
          rows: st.rows
            .filter((r: any) => r && typeof r === "object" && !Array.isArray(r))
            .map((r: any) => Object.fromEntries(Object.entries(r).map(([k, val]) => [k, String(val)]))),
        }))
    : [];
  if (validateSeeds(s, seeds).length > 0) return { ok: false, error: "bad_seeds" };
  return {
    ok: true,
    backup: {
      format: "pythonia.data.backup",
      version: 1,
      exportedAt: typeof v.exportedAt === "string" ? v.exportedAt : new Date().toISOString(),
      schema: s,
      seeds,
    },
  };
}

// ---------- runnable Python export ----------

function pyTripleSafe(text: string): string {
  return text.replace(/'''/g, "\\'\\'\\'");
}

/** Generates a runnable, formatted Python database module (sqlite3 by default). */
export function generateDatabasePython(schema: DbSchema, seeds: SeedTable[], migrations: Migration[] = []): string {
  const ddl = generateSchemaSql(schema);
  const seedSql = seeds.length ? generateSeedSql(schema, seeds) : "";
  const lines: string[] = [
    '"""Database module generated by the Pythonia visual data designer."""',
    "from __future__ import annotations",
    "",
    "import os",
    "import sqlite3",
    "from pathlib import Path",
    "",
    'ENGINE = "' + schema.engine + '"',
    'DATABASE_NAME = "' + schema.name.replace(/"/g, "") + '"',
    'SQLITE_PATH = Path(os.getenv("PYTHONIA_DB_PATH", DATABASE_NAME + ".db"))',
    "",
    "SCHEMA_SQL = r'''" + pyTripleSafe(ddl) + "'''",
    "",
    "SEED_SQL = r'''" + pyTripleSafe(seedSql) + "'''",
    "",
  ];
  if (migrations.length) {
    lines.push("MIGRATIONS: list[str] = [");
    for (const m of migrations) {
      lines.push("    r'''" + pyTripleSafe(migrationScript(m)) + "''',");
    }
    lines.push("]", "");
  } else {
    lines.push("MIGRATIONS: list[str] = []", "");
  }
  lines.push(
    "def connect() -> sqlite3.Connection:",
    '    """Open the SQLite database file (override with PYTHONIA_DB_PATH)."""',
    '    if ENGINE != "sqlite":',
    '        raise RuntimeError("Install psycopg and set DATABASE_URL for PostgreSQL; SQLite is the safe default.")',
    "    conn = sqlite3.connect(SQLITE_PATH)",
    '    conn.execute("PRAGMA foreign_keys = ON")',
    "    return conn",
    "",
    "def migrate(conn: sqlite3.Connection) -> None:",
    '    """Create tables from the schema (safe to run more than once)."""',
    "    conn.executescript(SCHEMA_SQL)",
    "    for script in MIGRATIONS:",
    "        conn.executescript(script)",
    "    conn.commit()",
    "",
    "def seed(conn: sqlite3.Connection) -> int:",
    '    """Insert sample rows once, when the tables are still empty."""',
    "    if not SEED_SQL.strip():",
    "        return 0",
    "    existing = conn.execute(\"SELECT COUNT(*) FROM sqlite_master WHERE type='table'\").fetchone()[0]",
    "    if existing == 0:",
    "        return 0",
    "    try:",
    "        conn.executescript(SEED_SQL)",
    "        conn.commit()",
    "    except sqlite3.IntegrityError:",
    "        return 0",
    "    return 1",
    "",
    "def main() -> None:",
    "    conn = connect()",
    "    migrate(conn)",
    "    seeded = seed(conn)",
    '    tables = conn.execute("SELECT name FROM sqlite_master WHERE type=\'table\' AND name NOT LIKE \'sqlite_%\' ORDER BY name").fetchall()',
    "    names = \", \".join(row[0] for row in tables)",
    '    print(f"Database {DATABASE_NAME} ready: {len(tables)} table(s): {names}" + (" (seeded)" if seeded else ""))',
    "    conn.close()",
    "",
    "",
    'if __name__ == "__main__":',
    "    main()",
    "",
  );
  return lines.join("\n");
}

/** Adds or updates data/database.py inside the project using a Raw Code block. */
export function applySchemaToProject(
  project: ProjectIR,
  schema: DbSchema,
  seeds: SeedTable[],
  migrations: Migration[] = [],
): ProjectIR {
  const code = generateDatabasePython(schema, seeds, migrations);
  const copy = structuredClone(project);
  let folder = copy.tree.find((n): n is FolderNode => n.kind === "folder" && n.name === "data");
  if (!folder) {
    folder = { id: newId("f"), kind: "folder", name: "data", children: [] };
    copy.tree.push(folder);
  }
  const stmt: Stmt = { id: newId("s"), kind: "raw", code, label: "database.py" };
  const existing = folder.children.find((n) => n.kind === "file" && n.name === "database") as FileNode | undefined;
  if (existing) {
    existing.body = [stmt];
  } else {
    const file: FileNode = { id: newId("f"), kind: "file", name: "database", body: [stmt] };
    folder.children.push(file);
  }
  copy.updatedAt = new Date().toISOString();
  return copy;
}
