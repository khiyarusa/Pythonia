import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import { GlossaryTip } from "./GlossaryTip";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import {
  applySchemaToProject,
  createBackup,
  diffSchema,
  generateSchemaSql,
  generateSeedSql,
  migrationScript,
  parseBackup,
  serializeBackup,
  typesFor,
  validateSchema,
  validateSeeds,
  type DbColumn,
  type DbEngine,
  type DbSchema,
  type Migration,
  type SeedTable,
} from "../../../../packages/core/src/data";
import { loadDataDesign, saveDataDesign, freshDataDesign, type DataDesignState } from "../dataStore";
import { recordQuestEvent } from "../progress";

function newId(prefix: string): string {
  try { return `${prefix}-${crypto.randomUUID().slice(0, 8)}`; } catch { return `${prefix}-${Math.random().toString(36).slice(2, 10)}`; }
}

export function DataDialog({
  t,
  lang,
  project,
  onApplyProject,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  onApplyProject: (next: ProjectIR) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [state, setState] = useState<DataDesignState>(() => {
    const existing = loadDataDesign(project.id);
    if (existing) return existing;
    const cleaned = project.name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
    const safeName = /[a-z0-9]/.test(cleaned) ? cleaned.replace(/^[0-9]+/, "app_") : "my_app";
    return freshDataDesign(safeName);
  });
  const [tab, setTab] = useState<"schema" | "seeds" | "sql" | "backup">("schema");
  const [seedTableId, setSeedTableId] = useState<string>(() => state.schema.tables[0]?.id ?? "");
  const [sqlTab, setSqlTab] = useState<"schema" | "seed" | "migration">("schema");
  const [notice, setNotice] = useState("");
  const [backupText, setBackupText] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");

  useEffect(() => { saveDataDesign(project.id, state); }, [project.id, state]);

  const issues = useMemo(() => [...validateSchema(state.schema), ...validateSeeds(state.schema, state.seeds)], [state.schema, state.seeds]);
  const schemaSql = useMemo(() => generateSchemaSql(state.schema), [state.schema]);
  const seedSql = useMemo(() => generateSeedSql(state.schema, state.seeds), [state.schema, state.seeds]);
  const pendingMigration = useMemo<Migration | null>(() => {
    const base = state.appliedSchema;
    if (!base) return null;
    if (JSON.stringify(base) === JSON.stringify(state.schema)) return null;
    const m = diffSchema(base, state.schema, t.data.migrationDefaultName);
    return m.steps.length ? m : null;
  }, [state.appliedSchema, state.schema, t.data.migrationDefaultName]);
  const latestMigration = pendingMigration ?? state.migrations[state.migrations.length - 1] ?? null;
  const migrationSqlText = latestMigration ? migrationScript(latestMigration) : "";

  const updateSchema = (fn: (schema: DbSchema) => void) => {
    setState((prev) => {
      const schema = JSON.parse(JSON.stringify(prev.schema)) as DbSchema;
      fn(schema);
      return { ...prev, schema };
    });
  };
  const updateSeeds = (fn: (seeds: SeedTable[]) => void) => {
    setState((prev) => {
      const seeds = JSON.parse(JSON.stringify(prev.seeds)) as SeedTable[];
      fn(seeds);
      return { ...prev, seeds };
    });
  };
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 2800);
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); flash(t.data.copied); }
    catch { flash(t.data.copyFailed); }
  };

  const changeEngine = (engine: DbEngine) => {
    updateSchema((s) => {
      s.engine = engine;
      const allowed = new Set<string>(typesFor(engine));
      for (const table of s.tables) {
        for (const col of table.columns) {
          if (!allowed.has(String(col.type).toUpperCase())) col.type = "TEXT";
          if (engine === "postgres" && col.autoIncrement) col.type = "SERIAL";
          if (engine === "sqlite" && col.autoIncrement) col.type = "INTEGER";
        }
      }
    });
  };

  const addTable = () => {
    const id = newId("tbl");
    let n = state.schema.tables.length + 1;
    while (state.schema.tables.some((tb) => tb.name === `table_${n}`)) n += 1;
    updateSchema((s) => {
      s.tables.push({
        id, name: `table_${n}`,
        columns: [
          { id: newId("col"), name: "id", type: "INTEGER", primaryKey: true, autoIncrement: true, notNull: true },
          { id: newId("col"), name: "name", type: "TEXT" },
        ],
      });
    });
    if (!seedTableId) setSeedTableId(id);
  };

  const updateTable = (tableId: string, fn: (table: DbSchema["tables"][number]) => void) => updateSchema((s) => {
    const table = s.tables.find((tb) => tb.id === tableId);
    if (table) fn(table);
  });

  const removeTable = (tableId: string) => {
    const removed = state.schema.tables.find((tb) => tb.id === tableId);
    updateSchema((s) => { s.tables = s.tables.filter((tb) => tb.id !== tableId); });
    updateSeeds((seeds) => { for (let i = seeds.length - 1; i >= 0; i--) if (seeds[i].tableId === tableId) seeds.splice(i, 1); });
    if (seedTableId === tableId) setSeedTableId(state.schema.tables.find((tb) => tb.id !== tableId)?.id ?? "");
    // Drop now-broken references from other tables.
    if (removed) {
      updateSchema((s) => {
        for (const tb of s.tables) for (const col of tb.columns) {
          if (col.references?.table === removed.name) delete col.references;
        }
      });
    }
  };

  const updateColumn = (tableId: string, columnId: string, patch: Partial<DbColumn>) => updateTable(tableId, (table) => {
    const col = table.columns.find((c) => c.id === columnId);
    if (col) Object.assign(col, patch);
  });
  const removeColumn = (tableId: string, columnId: string) => updateTable(tableId, (table) => {
    table.columns = table.columns.filter((c) => c.id !== columnId);
  });
  const addColumn = (tableId: string) => updateTable(tableId, (table) => {
    let n = table.columns.length + 1;
    while (table.columns.some((c) => c.name === `column_${n}`)) n += 1;
    table.columns.push({ id: newId("col"), name: `column_${n}`, type: "TEXT" });
  });

  const seedFor = (tableId: string): SeedTable => state.seeds.find((s) => s.tableId === tableId) ?? { tableId, rows: [] };
  const mutateSeedRows = (tableId: string, fn: (rows: Array<Record<string, string>>) => void) => updateSeeds((seeds) => {
    let entry = seeds.find((s) => s.tableId === tableId);
    if (!entry) { entry = { tableId, rows: [] }; seeds.push(entry); }
    fn(entry.rows);
    if (entry.rows.length === 0) seeds.splice(seeds.indexOf(entry), 1);
  });

  const apply = () => {
    if (issues.length > 0) { flash(t.data.fixIssuesFirst); return; }
    const migrations = [...state.migrations];
    if (pendingMigration) migrations.push(pendingMigration);
    const next = applySchemaToProject(project, state.schema, state.seeds, migrations);
    onApplyProject(next);
    setState((prev) => ({ ...prev, migrations, appliedSchema: JSON.parse(JSON.stringify(prev.schema)) }));
    recordQuestEvent("design-data");
    flash(t.data.applied);
  };

  const makeBackup = () => {
    const text = serializeBackup(createBackup(state.schema, state.seeds));
    setBackupText(text);
    try {
      const blob = new Blob([text], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${state.schema.name || "database"}.pythonia-backup.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* download optional; textarea always works */ }
  };

  const restoreBackup = () => {
    setImportError("");
    const parsed = parseBackup(importText.trim());
    if (!parsed.ok) { setImportError(t.data.backupErrors[parsed.error.split(":")[0]] ?? t.data.backupErrors.bad_json); return; }
    setState((prev) => ({ ...prev, schema: parsed.backup.schema, seeds: parsed.backup.seeds }));
    setSeedTableId(parsed.backup.schema.tables[0]?.id ?? "");
    recordQuestEvent("design-data");
    flash(t.data.restored);
  };

  const currentSeedTable = state.schema.tables.find((tb) => tb.id === seedTableId) ?? state.schema.tables[0];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay data-dialog" role="dialog" aria-modal="true" aria-labelledby="data-title" data-testid="data-dialog">
        <div className="modal-head">
          <div>
            <h2 id="data-title">🗄️ {t.data.title}</h2>
            <p className="muted small">{t.data.subtitle}</p>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="data-close">✕</button>
        </div>

        {notice && <div className="fix-notice inline" role="status" data-testid="data-notice">✨ {notice}</div>}

        <div className="segmented data-tabs" role="tablist">
          {(["schema", "seeds", "sql", "backup"] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)} data-testid={`data-tab-${id}`}>
              {t.data.tabs[id]}
            </button>
          ))}
        </div>

        {tab === "schema" && (
          <div className="data-panel" data-testid="data-schema-panel">
            <div className="data-top-row">
              <label className="field">
                <span className="field-label">{t.data.dbName}</span>
                <input className="text-input" dir="ltr" value={state.schema.name} onChange={(e) => updateSchema((s) => { s.name = e.target.value; })} data-testid="data-db-name" />
              </label>
              <label className="field">
                <span className="field-label">{t.data.engine}</span>
                <select className="text-input" value={state.schema.engine} onChange={(e) => changeEngine(e.target.value as DbEngine)} data-testid="data-engine">
                  <option value="sqlite">{t.data.engines.sqlite}</option>
                  <option value="postgres">{t.data.engines.postgres}</option>
                </select>
              </label>
            </div>

            {issues.length > 0 ? (
              <ul className="data-issues" role="alert" data-testid="data-issues">
                {issues.map((issue, i) => (
                  <li key={i} data-code={issue.code}>⚠ {issue.message[lang === "fa" ? "fa" : "en"]}</li>
                ))}
              </ul>
            ) : (
              <p className="data-ok" data-testid="data-no-issues">✓ {t.data.noIssues}</p>
            )}

            {state.schema.tables.map((table) => (
              <div key={table.id} className="data-table-card" data-testid="data-table" data-table-id={table.id}>
                <div className="data-table-head">
                  <input className="text-input" dir="ltr" aria-label={t.data.tableName} value={table.name} onChange={(e) => updateTable(table.id, (tb) => { tb.name = e.target.value; })} data-testid="data-table-name" />
                  <button type="button" className="btn danger-ghost small" onClick={() => removeTable(table.id)} data-testid="data-table-remove">🗑 {t.data.remove}</button>
                </div>
                <div className="data-columns">
                  {table.columns.map((col) => (
                    <div key={col.id} className="data-column-row" data-testid="data-column">
                      <input className="text-input narrow-input" dir="ltr" aria-label={t.data.columnName} value={col.name} onChange={(e) => updateColumn(table.id, col.id, { name: e.target.value })} data-testid="data-column-name" />
                      <select className="text-input narrow-input" aria-label={t.data.type} value={col.type} onChange={(e) => updateColumn(table.id, col.id, { type: e.target.value })} data-testid="data-column-type">
                        {[...new Set([...typesFor(state.schema.engine), col.type])].map((tp) => <option key={tp} value={tp}>{tp}</option>)}
                      </select>
                      <label className="tiny-check" title={t.data.pk}><input type="checkbox" checked={!!col.primaryKey} onChange={(e) => updateColumn(table.id, col.id, { primaryKey: e.target.checked, autoIncrement: e.target.checked ? col.autoIncrement : false })} /> PK</label>
                      <label className="tiny-check" title={t.data.auto}><input type="checkbox" checked={!!col.autoIncrement} onChange={(e) => updateColumn(table.id, col.id, { autoIncrement: e.target.checked, primaryKey: e.target.checked ? true : col.primaryKey })} /> AI</label>
                      <label className="tiny-check" title={t.data.notNull}><input type="checkbox" checked={!!col.notNull} onChange={(e) => updateColumn(table.id, col.id, { notNull: e.target.checked })} /> NN</label>
                      <label className="tiny-check" title={t.data.unique}><input type="checkbox" checked={!!col.unique} onChange={(e) => updateColumn(table.id, col.id, { unique: e.target.checked })} /> UQ</label>
                      <input className="text-input narrow-input" dir="ltr" placeholder={t.data.defaultPlaceholder} aria-label={t.data.defaultValue} value={col.defaultValue ?? ""} onChange={(e) => updateColumn(table.id, col.id, { defaultValue: e.target.value || undefined })} data-testid="data-column-default" />
                      <select
                        className="text-input narrow-input"
                        aria-label={t.data.references}
                        value={col.references ? `${col.references.table}.${col.references.column}` : ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          const [refTable, refCol] = v.split(".");
                          updateColumn(table.id, col.id, { references: v ? { table: refTable, column: refCol } : undefined });
                        }}
                        data-testid="data-column-ref"
                      >
                        <option value="">{t.data.noReference}</option>
                        {state.schema.tables.flatMap((tb) => tb.columns.filter((c) => c.primaryKey || c.unique).map((c) => (
                          <option key={`${tb.id}.${c.id}`} value={`${tb.name}.${c.name}`}>{tb.name}.{c.name}</option>
                        )))}
                      </select>
                      <button type="button" className="icon-btn small" aria-label={t.data.removeColumn} onClick={() => removeColumn(table.id, col.id)} data-testid="data-column-remove">✕</button>
                    </div>
                  ))}
                </div>
                <button type="button" className="btn ghost small" onClick={() => addColumn(table.id)} data-testid="data-add-column">＋ {t.data.addColumn}</button>
              </div>
            ))}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={addTable} data-testid="data-add-table">＋ {t.data.addTable}</button>
              <button type="button" className="btn primary" onClick={apply} data-testid="data-apply" disabled={issues.length > 0}>⚡ {t.data.apply}</button>
            </div>
            <p className="field-hint">{t.data.applyHint} <GlossaryTip term="database" lang={contentLang(lang)} /></p>
          </div>
        )}

        {tab === "seeds" && (
          <div className="data-panel" data-testid="data-seeds-panel">
            <p className="muted small">{t.data.seedsHint}</p>
            {state.schema.tables.length === 0 ? (
              <p className="muted">{t.data.noTables}</p>
            ) : (
              <>
                <div className="row-gap">
                  <label className="field-label" htmlFor="seed-table">{t.data.seedTable}</label>
                  <select id="seed-table" className="text-input narrow-input" value={currentSeedTable?.id ?? ""} onChange={(e) => setSeedTableId(e.target.value)} data-testid="data-seed-table">
                    {state.schema.tables.map((tb) => <option key={tb.id} value={tb.id}>{tb.name}</option>)}
                  </select>
                  <button type="button" className="btn ghost small" onClick={() => currentSeedTable && mutateSeedRows(currentSeedTable.id, (rows) => { rows.push({}); })} data-testid="data-add-seed-row">＋ {t.data.addRow}</button>
                </div>
                {currentSeedTable && (
                  <div className="data-seed-rows">
                    {seedFor(currentSeedTable.id).rows.map((row, ri) => (
                      <div key={ri} className="data-seed-row" data-testid="data-seed-row">
                        {currentSeedTable.columns.map((col) => (
                          <label key={col.id} className="field seed-field">
                            <span className="small muted" dir="ltr">{col.name}</span>
                            <input
                              className="text-input"
                              dir="ltr"
                              value={row[col.name] ?? ""}
                              placeholder={col.type}
                              onChange={(e) => mutateSeedRows(currentSeedTable.id, (rows) => { rows[ri] = { ...rows[ri], [col.name]: e.target.value }; })}
                            />
                          </label>
                        ))}
                        <button type="button" className="icon-btn small" aria-label={t.data.removeRow} onClick={() => mutateSeedRows(currentSeedTable.id, (rows) => { rows.splice(ri, 1); })} data-testid="data-seed-row-remove">✕</button>
                      </div>
                    ))}
                    {seedFor(currentSeedTable.id).rows.length === 0 && <p className="muted small" data-testid="data-seeds-empty">{t.data.noSeeds}</p>}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "sql" && (
          <div className="data-panel" data-testid="data-sql-panel">
            <div className="segmented">
              {(["schema", "seed", "migration"] as const).map((id) => (
                <button key={id} type="button" className={sqlTab === id ? "active" : ""} onClick={() => setSqlTab(id)} data-testid={`data-sql-tab-${id}`}>
                  {t.data.sqlTabs[id]}
                </button>
              ))}
            </div>
            {sqlTab === "migration" && (
              <div className={`data-migration ${latestMigration?.destructive ? "danger" : ""}`} data-testid="data-migration">
                {latestMigration ? (
                  <>
                    <strong>{latestMigration.destructive ? `⚠ ${t.data.destructiveWarning}` : `✓ ${t.data.safeMigration}`}</strong>
                    {latestMigration.destructive && <p className="small">{t.data.destructiveHint}</p>}
                  </>
                ) : (
                  <p className="muted small" data-testid="data-no-migration">{t.data.noMigration}</p>
                )}
              </div>
            )}
            <pre className="data-sql-preview" dir="ltr" data-testid="data-sql-preview">{sqlTab === "schema" ? schemaSql : sqlTab === "seed" ? seedSql : migrationSqlText || `-- ${t.data.noMigration}`}</pre>
            <div className="modal-actions">
              <button type="button" className="btn ghost small" onClick={() => copy(sqlTab === "schema" ? schemaSql : sqlTab === "seed" ? seedSql : migrationSqlText)} data-testid="data-copy-sql">📋 {t.data.copy}</button>
              <button type="button" className="btn primary small" onClick={apply} disabled={issues.length > 0} data-testid="data-apply-sql">⚡ {t.data.apply}</button>
            </div>
          </div>
        )}

        {tab === "backup" && (
          <div className="data-panel" data-testid="data-backup-panel">
            <h3>💾 {t.data.backupTitle}</h3>
            <p className="muted small">{t.data.backupHint}</p>
            <button type="button" className="btn ghost small" onClick={makeBackup} data-testid="data-export-backup">⬇ {t.data.exportBackup}</button>
            {backupText && <textarea className="text-input data-backup-text" readOnly dir="ltr" value={backupText} data-testid="data-backup-json" />}
            <h3>♻️ {t.data.restoreTitle}</h3>
            <p className="muted small">{t.data.restoreHint}</p>
            <textarea
              className="text-input data-backup-text"
              dir="ltr"
              placeholder={t.data.backupPlaceholder}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              data-testid="data-import-json"
            />
            {importError && <div className="field-error" role="alert" data-testid="data-import-error">{importError}</div>}
            <button type="button" className="btn primary small" onClick={restoreBackup} disabled={!importText.trim()} data-testid="data-restore">♻️ {t.data.restore}</button>
          </div>
        )}

        <div className="modal-actions data-foot">
          <span className="muted small" data-testid="data-status">
            {state.schema.engine === "postgres" ? t.data.postgresNote : t.data.sqliteNote}
          </span>
          <button type="button" className="btn ghost" onClick={onClose} data-testid="data-close-footer">{t.common.close}</button>
        </div>
      </div>
    </div>
  );
}
