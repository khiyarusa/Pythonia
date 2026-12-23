import { describe, expect, test } from "bun:test";
import {
  CANVAS_ABSOLUTE_MIN_SHARE,
  canvasShare,
  clampDrawerWidth,
  drawerDock,
  maxDrawerWidth,
  parseShellPrefs,
  serializeShellPrefs,
} from "../src/layout";

describe("stage 40 canvas-first layout", () => {
  test("canvas fills the workspace by default (>=75% viewport)", () => {
    const share = canvasShare({ width: 1440, height: 820 }, { width: 1440, height: 900 });
    expect(share).toBeGreaterThanOrEqual(0.75);
  });
  test("drawer width never shrinks canvas below 60% viewport width", () => {
    for (const vw of [800, 1024, 1440, 1920]) {
      const w = maxDrawerWidth(vw, 9999);
      expect(w / vw).toBeLessThanOrEqual(1 - CANVAS_ABSOLUTE_MIN_SHARE + 0.01);
    }
  });
  test("clamped drawer memory stays usable on small screens", () => {
    expect(clampDrawerWidth(5000, 1440)).toBeLessThanOrEqual(576);
    expect(clampDrawerWidth("bad", 1440)).toBe(420);
    expect(clampDrawerWidth(100, 1440)).toBe(240);
  });
  test("shell prefs round-trip and corrupt values fall back safely", () => {
    const prefs = { drawerWidth: 380, drawer: "code" as const, fullscreen: true };
    expect(parseShellPrefs(serializeShellPrefs(prefs))).toEqual(prefs);
    expect(parseShellPrefs("{oops")).toEqual({ drawerWidth: 420, drawer: null, fullscreen: false });
    expect(parseShellPrefs(JSON.stringify({ drawer: "evil", drawerWidth: -5 })).drawer).toBeNull();
  });
  test("RTL mirrors drawer docking", () => {
    expect(drawerDock("start", "ltr")).toBe("left");
    expect(drawerDock("start", "rtl")).toBe("right");
    expect(drawerDock("end", "ltr")).toBe("right");
    expect(drawerDock("end", "rtl")).toBe("left");
  });
});
