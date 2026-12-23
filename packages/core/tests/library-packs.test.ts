import { describe, expect, test } from "bun:test";
import {
  LIBRARY_PACKS,
  buildPackLockfile,
  cacheLibraryPacks,
  checkCompatibility,
  emptyPackState,
  hasPackUpdate,
  installPack,
  installPackSafe,
  isPackCachedOffline,
  libraryPack,
  offlineCacheSizeMb,
  packSizeMb,
  parseOfflineCache,
  parsePackState,
  removePack,
  serializePackLockfile,
  serializePackState,
  updatePack,
} from "../src/library-packs";
import { createProjectIR } from "../src/ir";
import { dependenciesOf } from "../src/packages";

describe("stage 46 one-click library packs", () => {
  test("six curated packs cover web/bot/data/game/automation/AI-lite with bilingual plain metadata", () => {
    expect(LIBRARY_PACKS.map((p) => p.id).sort()).toEqual(["ai-lite", "automation", "bot", "data", "game", "web"]);
    for (const p of LIBRARY_PACKS) {
      expect(p.name.fa).toMatch(/[\u0600-\u06FF]/);
      expect(p.desc.fa).toMatch(/[\u0600-\u06FF]/);
      expect(packagesValid(p.packages.map((x) => x.spec))).toBe(true);
      expect(packSizeMb(p)).toBeGreaterThan(0);
      expect(checkCompatibility(p, "3.12.0").ok).toBe(true);
      expect(checkCompatibility(p, "3.8.0").ok).toBe(false);
      expect(isPackCachedOffline(cacheLibraryPacks([p], "2026-01-01T00:00:00Z"), p.id)).toBe(true);
    }
    expect(libraryPack("nope")).toBeNull();
  });
  test("install adds dependencies, records state and is idempotent", () => {
    let project = createProjectIR("p", "Packs", "blank");
    let state = emptyPackState();
    const r1 = installPack(project, state, "web", "2026-01-01T00:00:00Z");
    expect(r1.ok).toBe(true);
    project = r1.project; state = r1.state;
    expect(dependenciesOf(project)).toEqual(["flask>=3.0", "requests>=2.31"]);
    expect(state.installed.web.version).toBe("1.0.0");
    const r2 = installPack(project, state, "web", "2026-01-02T00:00:00Z");
    expect(dependenciesOf(r2.project).length).toBe(2);
    expect(r2.changed).toEqual(["flask>=3.0", "requests>=2.31"]);
  });
  test("remove deletes only that pack's deps and keeps shared deps from other packs", () => {
    let project = createProjectIR("p", "Packs", "blank");
    let state = emptyPackState();
    for (const id of ["web", "automation"]) { const r = installPack(project, state, id); project = r.project; state = r.state; }
    expect(dependenciesOf(project)).toContain("python-dotenv>=1.0");
    const r = removePack(project, state, "automation");
    expect(r.ok).toBe(true);
    expect(dependenciesOf(r.project)).toContain("requests>=2.31");
    expect(dependenciesOf(r.project)).not.toContain("python-dotenv>=1.0");
    expect(r.state.installed.automation).toBeUndefined();
    expect(removePack(r.project, r.state, "automation").error).toBe("not_installed");
  });
  test("update reports available updates and applies current version", () => {
    let project = createProjectIR("p", "Packs", "blank");
    let state = installPack(project, emptyPackState(), "data").state;
    state.installed.data.version = "0.9.0";
    expect(hasPackUpdate(libraryPack("data")!, state)).toBe(true);
    const up = updatePack(project, { ...state }, "data", "2026-02-01T00:00:00Z");
    expect(up.ok).toBe(true);
    expect(up.state.installed.data.version).toBe("1.0.0");
    expect(hasPackUpdate(libraryPack("data")!, up.state)).toBe(false);
  });
  test("lockfile, offline cache and state parse/serialize safely", () => {
    const project = createProjectIR("p", "Packs", "blank");
    const state = installPack(project, emptyPackState(), "bot").state;
    const lock = buildPackLockfile(project, state, "2026-01-01T00:00:00Z");
    expect(JSON.parse(serializePackLockfile(lock)).packs[0].id).toBe("bot");
    expect(parsePackState(serializePackState(state)).installed.bot).toBeTruthy();
    expect(parsePackState("{broken").installed).toEqual({});
    const cache = cacheLibraryPacks(LIBRARY_PACKS, "2026-01-01T00:00:00Z");
    expect(parseOfflineCache(JSON.stringify(cache))?.packs.web.version).toBe("1.0.0");
    expect(parseOfflineCache("bad")).toBeNull();
    expect(offlineCacheSizeMb(cache)).toBeGreaterThan(50);
  });
  test("failure recovery leaves project/state untouched with friendly bilingual message", () => {
    const project = createProjectIR("p", "Packs", "blank");
    const state = emptyPackState();
    const bad = installPackSafe(project, state, "missing-pack");
    expect(bad.ok).toBe(false);
    expect(bad.project).toBe(project);
    expect(bad.state).toBe(state);
    expect(bad.rollback?.message.fa).toMatch(/[\u0600-\u06FF]/);
    const wrongPython = installPackSafe(project, state, "web", "2026-01-01T00:00:00Z", "3.8.0");
    expect(wrongPython.ok).toBe(false);
    expect(wrongPython.error).toBe("incompatible");
    expect(wrongPython.project).toBe(project);
  });
});

function packagesValid(specs: string[]): boolean {
  return specs.every((s) => /^[A-Za-z0-9_.-]+(\[[^\]]+\])?(>=|==|<=|~=|>|<)?\d[\w.]*$/.test(s));
}
