import { describe, expect, test } from "bun:test";
import { createProjectIR } from "../src/ir";
import {
  applySchemaToProject,
  columnSql,
  createBackup,
  createTableSql,
  defaultSchema,
  diffSchema,
  generateDatabasePython,
  generateSchemaSql,
  generateSeedSql,
  migrationScript,
  parseBackup,
  serializeBackup,
  typesFor,
  validateSchema,
  validateSeeds,
  type DbSchema,
  type SeedTable,
} from "../src/data";
import { generateProjectFiles } from "../src/codegen";

function schemaWithExtra(): DbSchema {
  const s = defaultSchema("tasks_app", "sqlite");
  s.tables.push({
    id: "tbl-users",
    name: "users",
    columns: [
      { id: "u-id", name: "id", type: "INTEGER", primaryKey: true, autoIncrement: true },
      { id: "u-name", name: "name", type: "TEXT", notNull: true, unique: true },
      { id: "u-task", name: "task_id", type: "INTEGER", references: { table: "tasks", column: "id" } },
    ],
  });
  return s;
}

describe("stage 26: visual database schema and SQL", () => {
  test("default schema validates and SQLite/Postgres type lists differ sensibly", () => {
    const s = defaultSchema();
    expect(validateSchema(s)).toEqual([]);
    expect(typesFor("sqlite")).toContain("INTEGER");
    expect(typesFor("postgres")).toContain("JSONB");
    expect(typesFor("sqlite")).not.toContain("JSONB");
    expect(columnSql(s.tables[0].columns[0], "sqlite")).toContain("PRIMARY KEY AUTOINCREMENT");
    expect(columnSql(s.tables[0].columns[0], "postgres")).toContain("SERIAL");
    expect(createTableSql(s.tables[0], "postgres")).toContain("CREATE TABLE IF NOT EXISTS \"tasks\"");
    const sql = generateSchemaSql(schemaWithExtra());
    expect(sql).toContain("REFERENCES \"tasks\"(\"id\")");
    expect(sql).toContain("UNIQUE");
  });

  test("validation catches bad names, duplicates, types, reserved words, defaults and bad references in EN/FA", () => {
    const s = defaultSchema("bad name!", "sqlite");
    s.tables[0].columns.push(
      { id: "c1", name: "title", type: "TEXT" },
      { id: "c2", name: "select", type: "TEXT" },
      { id: "c3", name: "x", type: "JSONB" },
      { id: "c4", name: "y", type: "INTEGER", defaultValue: "DROP TABLE" },
      { id: "c5", name: "z", type: "TEXT", references: { table: "missing", column: "id" } },
      { id: "c6", name: "id2", type: "TEXT", primaryKey: true },
    );
    const codes = validateSchema(s).map((i) => i.code);
    expect(codes).toContain("bad_db_name");
    expect(codes).toContain("duplicate_column");
    expect(codes).toContain("reserved_column_name");
    expect(codes).toContain("bad_type");
    expect(codes).toContain("bad_default");
    expect(codes).toContain("bad_reference_table");
    expect(codes).toContain("multiple_primary_keys");
    for (const issue of validateSchema(s)) {
      expect(issue.message.en.length).toBeGreaterThan(5);
      expect(/[\u0600-\u06FF]/.test(issue.message.fa)).toBe(true);
    }
    expect(validateSchema({ ...s, tables: [] }).some((i) => i.code === "no_tables")).toBe(true);
    expect(validateSchema({ ...s, engine: "mysql" as any }).some((i) => i.code === "bad_engine")).toBe(true);
    const noCols = defaultSchema();
    noCols.tables[0].columns = [];
    expect(validateSchema(noCols).some((i) => i.code === "table_no_columns")).toBe(true);
    const badRefCol = defaultSchema();
    badRefCol.tables[0].columns[1].references = { table: "tasks", column: "nope" };
    expect(validateSchema(badRefCol).some((i) => i.code === "bad_reference_column")).toBe(true);
  });

  test("migrations add tables/columns, rename and drop safely for SQLite and Postgres", () => {
    const before = defaultSchema("app", "sqlite");
    const after = JSON.parse(JSON.stringify(before)) as DbSchema;
    after.tables[0].columns.push({ id: "new-col", name: "priority", type: "INTEGER", defaultValue: "1" });
    after.tables.push({
      id: "tbl-notes", name: "notes",
      columns: [{ id: "n1", name: "id", type: "INTEGER", primaryKey: true }, { id: "n2", name: "body", type: "TEXT" }],
    });
    after.tables[0].name = "jobs";
    const mig = diffSchema(before, after);
    expect(mig.steps.some((s) => s.op === "create_table" && s.table === "notes")).toBe(true);
    expect(mig.steps.some((s) => s.op === "rename_table")).toBe(true);
    expect(mig.steps.some((s) => s.op === "add_column" && s.sql.includes("\"priority\""))).toBe(true);
    expect(mig.destructive).toBe(false);
    expect(migrationScript(mig)).toContain("Migration:");
    expect(mig.sql.join("\n")).toContain("ALTER TABLE");

    // SQLite removal rebuilds the table and warns the user.
    const removed = JSON.parse(JSON.stringify(before)) as DbSchema;
    removed.tables[0].columns = removed.tables[0].columns.filter((c) => c.name !== "done");
    const dropMig = diffSchema(before, removed);
    expect(dropMig.steps.some((s) => s.op === "rebuild_table")).toBe(true);
    expect(dropMig.destructive).toBe(true);
    expect(dropMig.steps.find((s) => s.op === "rebuild_table")?.sql).toContain("CREATE TABLE \"__new_tasks\"");
    expect(migrationScript(dropMig)).toContain("WARNING");

    // Dropping a whole table.
    const dropped = defaultSchema();
    dropped.tables.push({ id: "tmp", name: "tmp", columns: [{ id: "tmpc", name: "id", type: "INTEGER" }] });
    const dropTbl = diffSchema(dropped, defaultSchema());
    expect(dropTbl.steps.some((s) => s.op === "drop_table")).toBe(true);
    expect(dropTbl.destructive).toBe(true);

    // Postgres alters columns in place.
    const pgBefore: DbSchema = { ...defaultSchema("pg", "postgres"), engine: "postgres" };
    const pgAfter = JSON.parse(JSON.stringify(pgBefore)) as DbSchema;
    pgAfter.tables[0].columns[1].type = "VARCHAR(255)";
    pgAfter.tables[0].columns[1].defaultValue = "'new'";
    const pgMig = diffSchema(pgBefore, pgAfter);
    expect(pgMig.steps.some((s) => s.op === "alter_column" && s.sql.includes("SET DEFAULT"))).toBe(true);
    expect(pgMig.steps.some((s) => s.op === "alter_column" && s.sql.includes("TYPE VARCHAR(255)"))).toBe(true);
    expect(pgMig.steps.some((s) => s.op === "alter_column" && s.sql.includes("SET NOT NULL"))).toBe(true);
  });

  test("seeds generate escaped INSERT statements for both engines and validate columns", () => {
    const s = schemaWithExtra();
    const seeds: SeedTable[] = [
      { tableId: s.tables[0].id, rows: [{ id: "1", title: "O'Reilly", done: "1", created_at: "CURRENT_TIMESTAMP" }] },
    ];
    const sqlite = generateSeedSql(s, seeds);
    expect(sqlite).toContain("INSERT INTO \"tasks\"");
    expect(sqlite).toContain("'O''Reilly'");
    expect(sqlite).toContain("INSERT INTO \"tasks\" (\"id\", \"title\", \"done\", \"created_at\") VALUES (1, 'O''Reilly', 1, 'CURRENT_TIMESTAMP')");
    expect(validateSeeds(s, seeds)).toEqual([]);
    const bad: SeedTable[] = [{ tableId: s.tables[0].id, rows: [{ nope: "x" }] }, { tableId: "missing", rows: [] }];
    expect(validateSeeds(s, bad).map((i) => i.code)).toEqual(["seed_missing_column", "seed_missing_table"]);

    const pg: DbSchema = { ...s, engine: "postgres" };
    pg.tables.push({
      id: "flags", name: "flags",
      columns: [{ id: "f1", name: "on", type: "BOOLEAN" }, { id: "f2", name: "payload", type: "JSONB" }],
    });
    const pgSql = generateSeedSql(pg, [{ tableId: "flags", rows: [{ on: "true", payload: "{\"a\": 1}" }] }]);
    expect(pgSql).toContain("TRUE");
    expect(pgSql).toContain("::jsonb");
  });

  test("runnable SQLite database module executes schema, seeds and idempotent migrate", async () => {
    const s = schemaWithExtra();
    const seeds: SeedTable[] = [
      { tableId: s.tables[0].id, rows: [{ id: "1", title: "First task", done: "0", created_at: "2026-01-01" }] },
    ];
    const code = generateDatabasePython(s, seeds);
    expect(code).toContain("import sqlite3");
    expect(code).toContain("def migrate(");
    expect(code).toContain("def seed(");
    const proc = Bun.spawnSync(
      ["python3", "-c", code],
      {
        env: { ...process.env, PYTHONIA_DB_PATH: require("node:path").join(require("node:os").tmpdir(), "pythonia-data-test-" + Date.now() + ".db") },
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    expect(proc.stderr.toString()).toBe("");
    expect(proc.exitCode).toBe(0);
    expect(proc.stdout.toString()).toContain("Database tasks_app ready: 2 table(s)");
    expect(proc.stdout.toString()).toContain("(seeded)");
  });

  test("backup/restore round-trips schema + seeds and rejects corrupt or unsafe backups", () => {
    const s = schemaWithExtra();
    const seeds: SeedTable[] = [{ tableId: s.tables[0].id, rows: [{ id: "1", title: "Backup task" }] }];
    const backup = createBackup(s, seeds, "2026-05-01T00:00:00.000Z");
    const json = serializeBackup(backup);
    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.exportedAt).toBe("2026-05-01T00:00:00.000Z");
      expect(parsed.backup.schema.tables.length).toBe(2);
      expect(parsed.backup.seeds[0].rows[0].title).toBe("Backup task");
    }
    expect(parseBackup("{not json").ok).toBe(false);
    expect(parseBackup("[]").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ format: "wrong" })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, version: 2 })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, schema: { engine: "mysql", tables: [] } })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, schema: { ...s, tables: [] } })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, seeds: [{ tableId: s.tables[0].id, rows: [{ ghost: "1" }] }] })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, seeds: "nope" })).ok).toBe(true);
    expect(parseBackup("x".repeat(2_100_000)).ok).toBe(false);
  });

  test("applySchemaToProject writes/updates data/database.py mirroring tree and exports it", () => {
    const project = createProjectIR("p", "Data App", "blank");
    const s = defaultSchema();
    const seeds: SeedTable[] = [{ tableId: s.tables[0].id, rows: [{ id: "1", title: "Hi" }] }];
    const mig = diffSchema(defaultSchema(), s);
    const updated = applySchemaToProject(project, s, seeds, [mig]);
    const dataFolder = updated.tree.find((n) => n.kind === "folder" && n.name === "data");
    expect(dataFolder).toBeTruthy();
    const files = generateProjectFiles(updated);
    const dbFile = files.find((f) => f.path === "data/database.py");
    expect(dbFile?.content).toContain("Database module generated by the Pythonia visual data designer");
    expect(dbFile?.content).toContain("MIGRATIONS");
    // Re-applying updates in place rather than duplicating folders/files.
    const again = applySchemaToProject(updated, s, seeds, []);
    const folder = again.tree.find((n) => n.kind === "folder" && n.name === "data") as any;
    expect(folder.children.filter((n: any) => n.kind === "file").length).toBe(1);
    expect(again.tree.filter((n) => n.kind === "folder" && n.name === "data").length).toBe(1);
  });
});
