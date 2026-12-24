import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import "./styles/app.css";
import { LANGUAGES, detectLanguage, dictionaries, dirFor, loadLanguageDictionary, type Language } from "./i18n";
import {
  STORAGE_KEYS,
  createProjectSummary,
  loadProjects,
  saveProjects,
  type ProjectSummary,
  type StarterId,
  type View,
} from "./types";
import { Home } from "./components/Home";
const Wizard = lazy(() => import("./components/Wizard").then((m) => ({ default: m.Wizard })));
const Tour = lazy(() => import("./components/Tour").then((m) => ({ default: m.Tour })));
const Settings = lazy(() => import("./components/Settings").then((m) => ({ default: m.Settings })));
const Workspace = lazy(() => import("./components/Workspace").then((m) => ({ default: m.Workspace })));
const ImportDialog = lazy(() => import("./components/ImportDialog").then((m) => ({ default: m.ImportDialog })));
const TemplatesView = lazy(() => import("./components/TemplatesView").then((m) => ({ default: m.TemplatesView })));
const LearnView = lazy(() => import("./components/LearnView").then((m) => ({ default: m.LearnView })));
const GalleryView = lazy(() => import("./components/GalleryView").then((m) => ({ default: m.GalleryView })));
import type { RemixMeta } from "../../../packages/core/src/gallery";
import { recordQuestEvent } from "./progress";
import type { LearnAction } from "../../../packages/core/src/learning";
import type { CustomizeOptions } from "../../../packages/core/src/customize";
import { loadProjectIR, saveProjectIR } from "./irStore";
import { isSoundEnabled, setSoundEnabled, playSound } from "./sound";
import { LivingBackground } from "./components/LivingBackground";
import { Skeleton, ToastViewport } from "./components/Motion";
import type { ShareBundle } from "../../../packages/core/src/collab";
import {
  isValidProjectIR,
  type ProjectIR,
} from "../../../packages/core/src/ir";
import { loadMode, saveMode, type UiMode } from "./simplify";
import { startGuided } from "./guided";
import { applyAdaptiveQuality, autoLowPowerFromFrameRate, isLowPowerEnabled, sampleFrameRate, setLowPowerEnabled } from "./alive";

function query(name: string): string | null {
  try {
    return new URLSearchParams(location.search).get(name);
  } catch {
    return null;
  }
}

export function App() {
  const [lang, setLang] = useState<Language>(() => {
    const qp = query("lang");
    if (qp === "en" || qp === "fa") return qp;
    return detectLanguage();
  });
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const qp = query("theme");
    if (qp === "dark" || qp === "light") return qp;
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [calm, setCalm] = useState<boolean>(() => {
    try {
      return query("calm") === "1" || localStorage.getItem(STORAGE_KEYS.calm) === "1";
    } catch {
      return false;
    }
  });
  const [density, setDensity] = useState<"comfortable" | "compact">(() => {
    try {
      if (query("density") === "compact") return "compact";
      if (query("density") === "comfortable") return "comfortable";
      return localStorage.getItem(STORAGE_KEYS.density) === "compact" ? "compact" : "comfortable";
    } catch {
      return "comfortable";
    }
  });
  const [palette, setPalette] = useState<"standard" | "deuteranopia" | "tritanopia">(() => {
    try {
      const qp = query("palette");
      if (qp === "standard" || qp === "deuteranopia" || qp === "tritanopia") return qp;
      const saved = localStorage.getItem("pythonia.palette");
      if (saved === "standard" || saved === "deuteranopia" || saved === "tritanopia") return saved;
    } catch { /* ignore */ }
    return "standard";
  });
  const [dyslexia, setDyslexia] = useState<boolean>(() => {
    try {
      return query("dyslexia") === "1" || localStorage.getItem("pythonia.dyslexia") === "1";
    } catch {
      return false;
    }
  });
  const [lowPower, setLowPower] = useState<boolean>(() => isLowPowerEnabled());
  const applyLowPower = (on: boolean) => {
    setLowPower(on);
    setLowPowerEnabled(on);
  };
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const applySound = (on: boolean) => {
    setSoundOn(on);
    setSoundEnabled(on);
    if (on) playSound("snap");
  };
  const [projects, setProjects] = useState<ProjectSummary[]>(() => loadProjects());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<View>(() => {
    const v = query("view");
    return v === "settings" || v === "templates" || v === "learn" || v === "gallery" ? v : "home";
  });
  const [wizardOpen, setWizardOpen] = useState(() => query("wizard") === "1");
  const [mode, setMode] = useState<UiMode>(() => loadMode());
  const [projectIR, setProjectIR] = useState<ProjectIR | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => {
    if (query("tour") === "1") return true;
    if (query("skipTour") === "1") return false;
    try {
      return localStorage.getItem(STORAGE_KEYS.onboarded) !== "1";
    } catch {
      return false;
    }
  });

  const t = useMemo(() => dictionaries[lang], [lang]);
  const changeLang = (next: Language) => {
    void loadLanguageDictionary(next).then(() => setLang(next));
  };
  const activeProject = projects.find((p) => p.id === activeId) ?? null;

  useEffect(() => {
    if (view === "project" && activeProject) {
      setProjectIR(loadProjectIR(activeProject));
    }
  }, [view, activeProject?.id]);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    saveMode(mode);
  }, [mode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirFor(lang);
    document.title = lang === "fa" ? "پایتونیا" : "Pythonia";
    try { localStorage.setItem(STORAGE_KEYS.lang, lang); } catch { /* ignore */ }
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(STORAGE_KEYS.theme, theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.motion = calm ? "reduced" : "full";
    try { localStorage.setItem(STORAGE_KEYS.calm, calm ? "1" : "0"); } catch { /* ignore */ }
    document.documentElement.dataset.lowPower = lowPower ? "1" : "0";
    applyAdaptiveQuality({ reducedMotion: calm, lowPower });
  }, [calm, lowPower]);

  useEffect(() => {
    // Stage 65: automatic weak-system mode when measured FPS is low (manual switch always wins).
    if (lowPower || query("autoLowPower") === "0") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void sampleFrameRate(700).then((fps) => {
        if (cancelled) return;
        if (autoLowPowerFromFrameRate(fps)) applyLowPower(true);
      });
    }, 900);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    try { localStorage.setItem(STORAGE_KEYS.density, density); } catch { /* ignore */ }
  }, [density]);

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    try { localStorage.setItem("pythonia.palette", palette); } catch { /* ignore */ }
  }, [palette]);

  useEffect(() => {
    document.documentElement.dataset.dyslexia = dyslexia ? "1" : "0";
    try { localStorage.setItem("pythonia.dyslexia", dyslexia ? "1" : "0"); } catch { /* ignore */ }
  }, [dyslexia]);

  const persist = (next: ProjectSummary[]) => {
    setProjects(next);
    saveProjects(next);
  };

  const markOnboarded = () => {
    try { localStorage.setItem(STORAGE_KEYS.onboarded, "1"); } catch { /* ignore */ }
  };

  const handleCreate = (name: string, starter: StarterId): ProjectSummary => {
    const p = createProjectSummary(name, starter);
    persist([p, ...projects]);
    setActiveId(p.id);
    recordQuestEvent("create-project");
    if (query("guided") !== "0" && (query("skipTour") !== "1" || query("guided") === "1")) startGuided(p.id);
    return p;
  };

  const handleOpen = (p: ProjectSummary) => {
    setActiveId(p.id);
    setView("project");
  };

  const handleDelete = (id: string) => {
    persist(projects.filter((p) => p.id !== id));
    try { localStorage.removeItem(`pythonia.ir.${id}`); } catch { /* ignore */ }
    if (activeId === id) setActiveId(null);
  };

  const openWizard = () => setWizardOpen(true);

  const openWorkspace = (p: ProjectSummary) => {
    setActiveId(p.id);
    setWizardOpen(false);
    setView("project");
  };

  const handleImported = (result: any) => {
    if (!result?.project || !isValidProjectIR(result.project)) return;
    const project = result.project as ProjectIR;
    let id = project.id;
    if (projects.some((p) => p.id === id)) id = "import-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    let name = (project.name || "Imported Project").trim() || "Imported Project";
    if (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) {
      let n = 2;
      const base = name;
      while (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) name = `${base} ${n++}`;
    }
    const now = new Date().toISOString();
    const savedProject: ProjectIR = { ...project, id, name, updatedAt: now };
    const summary: ProjectSummary = { id, name, starter: "blank", createdAt: now, updatedAt: now };
    saveProjectIR(savedProject);
    persist([summary, ...projects]);
    setActiveId(id);
    setProjectIR(savedProject);
    setImportOpen(false);
    setView("project");
    recordQuestEvent("import-python");
  };

  const handleUseTemplate = async (templateId: string, options?: CustomizeOptions) => {
    let project: ProjectIR | null;
    if (options) {
      const { customizeProject } = await import("../../../packages/core/src/customize");
      const result = customizeProject(templateId, options);
      if (!result.ok || !result.project) return;
      project = result.project;
      if (result.envKey && result.envValueLocal) {
        try { localStorage.setItem(`pythonia.local.env.${project.id}`, JSON.stringify({ [result.envKey]: result.envValueLocal })); } catch { /* ignore */ }
      }
    } else {
      const { instantiateTemplate } = await import("../../../packages/core/src/templates");
      project = instantiateTemplate(templateId);
    }
    if (!project) return;
    let id = project.id;
    if (projects.some((p) => p.id === id)) id = "tpl-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    let name = project.name.trim() || "Template Project";
    if (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) {
      const base = name;
      let n = 2;
      while (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) name = `${base} ${n++}`;
    }
    const now = new Date().toISOString();
    const savedProject: ProjectIR = { ...project, id, name, updatedAt: now };
    const summary: ProjectSummary = { id, name, starter: "blank", createdAt: now, updatedAt: now };
    saveProjectIR(savedProject);
    persist([summary, ...projects]);
    setActiveId(id);
    setProjectIR(savedProject);
    setView("project");
    recordQuestEvent("use-template");
    recordQuestEvent(`use-template-${templateId}`);
    const aliases: Record<string, string> = {
      "telegram-bot": "use-template-telegram-bot",
      "simple-website": "use-template-website",
      "game-2d": "use-template-game",
      "file-organizer": "use-template-automation",
      "weather-dashboard": "use-template-weather",
    };
    if (aliases[templateId]) recordQuestEvent(aliases[templateId]);
    try {
      localStorage.setItem("pythonia.lastTemplate", templateId);
      localStorage.setItem(`pythonia.ir.template.${id}`, templateId);
    } catch { /* ignore */ }
    if (options && (options.title || options.token || options.theme || options.headline || (options.name && options.name !== project.name))) {
      if (options.title || options.token || options.theme || options.headline) recordQuestEvent("customize-template");
    }
  };

  const handleUseRemix = (project: ProjectIR, meta: RemixMeta) => {
    let id = project.id;
    if (projects.some((p) => p.id === id)) id = "remix-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    let name = project.name.trim() || "Remix Project";
    if (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) {
      const base = name;
      let n = 2;
      while (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) name = `${base} ${n++}`;
    }
    const now = new Date().toISOString();
    const savedProject: ProjectIR = { ...project, id, name, updatedAt: now };
    const summary: ProjectSummary = {
      id, name, starter: "blank", createdAt: now, updatedAt: now,
      remixOfId: meta.remixOfId, remixOfTitle: meta.remixOfTitle, rootId: meta.rootId,
    };
    saveProjectIR(savedProject);
    persist([summary, ...projects]);
    setActiveId(id);
    setProjectIR(savedProject);
    setView("project");
    recordQuestEvent("use-template");
  };

  const importProjectCopy = (source: ProjectIR, nameOverride?: string): { savedProject: ProjectIR; summary: ProjectSummary } => {
    let id = "shared-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    while (projects.some((p) => p.id === id)) id += "x";
    let baseName = (nameOverride || source.name || "Shared Project").trim().slice(0, 60) || "Shared Project";
    let name = baseName;
    let n = 2;
    while (projects.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) name = `${baseName} ${n++}`;
    const now = new Date().toISOString();
    const savedProject: ProjectIR = { ...(JSON.parse(JSON.stringify(source)) as ProjectIR), id, name, updatedAt: now };
    const summary: ProjectSummary = { id, name, starter: "blank", createdAt: now, updatedAt: now };
    saveProjectIR(savedProject);
    persist([summary, ...projects]);
    return { savedProject, summary };
  };

  const handleImportShared = (shared: ProjectIR, meta: ShareBundle) => {
    if (!isValidProjectIR(shared)) return;
    const { savedProject } = importProjectCopy(shared, meta.title || shared.name);
    setActiveId(savedProject.id);
    setProjectIR(savedProject);
    setView("project");
    recordQuestEvent("share-project");
  };

  useEffect(() => {
    const onNavigate = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail === "settings" || detail === "home" || detail === "learn" || detail === "templates" || detail === "gallery") {
        setView(detail as View);
      }
    };
    window.addEventListener("pythonia-navigate", onNavigate);
    return () => window.removeEventListener("pythonia-navigate", onNavigate);
  }, []);

  useEffect(() => {
    const shareParam = query("share");
    const classroomParam = query("classroom");
    const stripParams = () => {
      try {
        const u = new URL(location.href);
        u.searchParams.delete("share");
        u.searchParams.delete("classroom");
        history.replaceState(null, "", u.toString());
      } catch { /* ignore */ }
    };
    let cancelled = false;
    void (async () => {
      if (shareParam) {
        const { decodeShareBundle } = await import("../../../packages/core/src/collab");
        if (cancelled) return;
        const decoded = decodeShareBundle(shareParam);
        if (decoded.ok) {
          const { savedProject } = importProjectCopy(decoded.bundle.project, decoded.bundle.title || decoded.bundle.project.name);
          setActiveId(savedProject.id);
          setProjectIR(savedProject);
          setView("project");
          recordQuestEvent("share-project");
        }
        stripParams();
        return;
      }
      if (classroomParam) {
        const [{ decodeClassroomKit }, { saveClassroom }] = await Promise.all([
          import("../../../packages/core/src/collab"),
          import("./collabStore"),
        ]);
        if (cancelled) return;
        const decoded = decodeClassroomKit(classroomParam);
        if (decoded.ok) {
          const { savedProject } = importProjectCopy(decoded.kit.project, decoded.kit.project.name);
          saveClassroom({ kit: decoded.kit, link: location.href, active: true, doneTasks: [] });
          setActiveId(savedProject.id);
          setProjectIR(savedProject);
          setView("project");
          recordQuestEvent("share-project");
        }
        stripParams();
      }
    })();
    return () => { cancelled = true; };
    // URL-based imports run once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLearnAction = (action: LearnAction) => {
    const hasActive = !!activeId && projects.some((p) => p.id === activeId);
    switch (action) {
      case "open-wizard":
        setView("home");
        setWizardOpen(true);
        break;
      case "open-templates":
        setView("templates");
        break;
      case "open-import":
        setView("home");
        setImportOpen(true);
        break;
      case "open-workspace":
        if (hasActive) setView("project");
        else { setView("home"); setWizardOpen(true); }
        break;
      case "open-export":
        if (hasActive) {
          setView("project");
          setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-open-panel", { detail: "export" })), 300);
        } else { setView("home"); setWizardOpen(true); }
        break;
      case "open-packages":
        if (hasActive) {
          setView("project");
          setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-open-panel", { detail: "packages" })), 300);
        } else { setView("home"); setWizardOpen(true); }
        break;
      case "open-data":
        if (hasActive) {
          setView("project");
          setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-open-panel", { detail: "data" })), 300);
        } else { setView("home"); setWizardOpen(true); }
        break;
      case "open-marketplace":
        if (hasActive) {
          setView("project");
          setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-open-panel", { detail: "marketplace" })), 300);
        } else { setView("home"); setWizardOpen(true); }
        break;
      case "open-tour":
        setTourOpen(true);
        break;
    }
  };

  const navTo = (target: View) => {
    if (target === "project" && !activeProject) {
      setWizardOpen(true);
      return;
    }
    setView(target);
  };

  const viewLabel = view === "project"
    ? (activeProject?.name ?? t.nav.workspace)
    : (t.nav[view as keyof typeof t.nav] ?? "");

  return (
    <>
    <LivingBackground />
    <ToastViewport t={t} />
    <div className="shell" data-mode={mode}>
      <a href="#main-content" className="skip-link" data-testid="skip-link">{t.a11y.skipToContent}</a>
      <header className="topbar">
        <button className="brand" onClick={() => setView("home")} aria-label="Pythonia home">
          <span className="brand-mark" aria-hidden="true">Py</span>
          <span className="brand-name">Pythonia</span>
        </button>
        <nav className="main-nav" aria-label="Main">
          {(["home", "project", "templates", "learn", "gallery", "settings"] as View[]).map((v) => {
            const label = v === "project" ? t.nav.workspace : t.nav[v as keyof typeof t.nav];
            return (
              <button
                key={v}
                className={`nav-btn ${view === v ? "active" : ""} ${["project", "templates", "gallery"].includes(v) ? "advanced-only" : ""}`}
                onClick={() => navTo(v)}
                aria-current={view === v ? "page" : undefined}
                data-testid={`nav-${v}`}
              >
                {label}
              </button>
            );
          })}
        </nav>
        <div className="top-actions">
          <label className="visually-hidden" htmlFor="lang-select">{t.a11y.language}</label>
          <select
            id="lang-select"
            className="chip lang-select"
            value={lang}
            onChange={(e) => changeLang(e.target.value as Language)}
            aria-label={t.a11y.language}
            data-testid="lang-select"
          >
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <button
            className="chip icon-chip"
            onClick={() => applySound(!soundOn)}
            aria-label={`${t.settings.sound}: ${soundOn ? t.settings.soundOn : t.settings.soundOff}`}
            aria-pressed={soundOn}
            title={soundOn ? t.settings.soundOff : t.settings.soundOn}
            data-testid="sound-toggle"
          >
            {soundOn ? "🔊" : "🔇"}
          </button>
          <button className="chip icon-chip" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-label={t.shell.theme}>
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <button className="chip icon-chip" onClick={() => setCalm(!calm)} aria-pressed={calm} aria-label={t.shell.calm}>
            {calm ? "🐢" : "🌸"}
          </button>
        </div>
      </header>

      <div className="sr-only" role="status" aria-live="polite" data-testid="sr-status">
        {t.a11y.viewAnnouncement.replace("{view}", viewLabel)}
      </div>

      <Suspense fallback={<div className="loading-panel clay" role="status" data-testid="loading-panel" aria-label={t.common.loading}><Skeleton lines={3} /></div>}>
      <main id="main-content" className="view-area" tabIndex={-1}>
        {view === "home" && (
          <Home
            t={t}
            lang={lang}
            projects={projects}
            onStart={openWizard}
            onTour={() => setTourOpen(true)}
            onImport={() => setImportOpen(true)}
            onLearn={() => setView("learn")}
            onOpen={handleOpen}
            onDelete={handleDelete}
            onTemplates={() => setView("templates")}
            onGallery={() => setView("gallery")}
            onOpenWorkspace={handleOpen}
          />
        )}

        {view === "project" && activeProject && projectIR && (
          <Workspace
            t={t}
            lang={lang}
            palette={palette}
            mode={mode}
            projectSummary={activeProject}
            project={projectIR}
            onChange={(next) => {
              setProjectIR(next);
              saveProjectIR(next);
            }}
            onBackHome={() => setView("home")}
            onImportShared={handleImportShared}
          />
        )}

        {view === "settings" && (
          <Settings
            t={t}
            lang={lang}
            theme={theme}
            calm={calm}
            palette={palette}
            dyslexia={dyslexia}
            soundOn={soundOn}
            onSetLang={changeLang}
            onSetTheme={setTheme}
            onSetCalm={setCalm}
            onSetSound={applySound}
            onSetPalette={setPalette}
            onSetDyslexia={setDyslexia}
            mode={mode}
            density={density}
            onSetDensity={setDensity}
            lowPower={lowPower}
            onSetLowPower={applyLowPower}
            onSetMode={setMode}
            onReplayTour={() => setTourOpen(true)}
            onResetProjects={() => { persist([]); setActiveId(null); }}
          />
        )}

        {view === "templates" && (
          <TemplatesView t={t} lang={lang} onUse={handleUseTemplate} />
        )}

        {view === "learn" && (
          <LearnView t={t} lang={lang} onAction={handleLearnAction} onUseTemplate={handleUseTemplate} />
        )}

        {view === "gallery" && (
          <GalleryView
            t={t}
            lang={lang}
            projects={projects}
            getProject={(id) => {
              const summary = projects.find((p) => p.id === id);
              return summary ? loadProjectIR(summary) : null;
            }}
            onRemix={handleUseRemix}
          />
        )}
      </main>


      <nav className="mobile-nav" aria-label={t.mobile.navLabel} data-testid="mobile-nav">
        <button
          type="button"
          className={`mobile-nav-btn ${view === "home" ? "active" : ""}`}
          data-testid="mobile-nav-home"
          aria-current={view === "home" ? "page" : undefined}
          onClick={() => navTo("home")}
        >
          <span aria-hidden="true">🏠</span>
          <span>{t.mobile.home}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${view === "project" ? "active" : ""}`}
          data-testid="mobile-nav-build"
          aria-current={view === "project" ? "page" : undefined}
          onClick={() => navTo("project")}
        >
          <span aria-hidden="true">🧱</span>
          <span>{t.mobile.build}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${view === "learn" ? "active" : ""}`}
          data-testid="mobile-nav-learn"
          aria-current={view === "learn" ? "page" : undefined}
          onClick={() => navTo("learn")}
        >
          <span aria-hidden="true">🎓</span>
          <span>{t.mobile.learn}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${view === "settings" ? "active" : ""}`}
          data-testid="mobile-nav-more"
          aria-current={view === "settings" ? "page" : undefined}
          onClick={() => navTo("settings")}
        >
          <span aria-hidden="true">⚙️</span>
          <span>{t.mobile.more}</span>
        </button>
      </nav>

      {importOpen && (
        <ImportDialog
          t={t}
          lang={lang}
          onClose={() => setImportOpen(false)}
          onImported={handleImported}
        />
      )}

      {wizardOpen && (
        <Wizard
          t={t}
          lang={lang}
          existingNames={projects.map((p) => p.name)}
          onCancel={() => setWizardOpen(false)}
          onCreate={handleCreate}
          onOpenWorkspace={openWorkspace}
          onBackHome={() => { setWizardOpen(false); setView("home"); }}
        />
      )}

      {tourOpen && (
        <Tour
          t={t}
          onSkip={() => { markOnboarded(); setTourOpen(false); }}
          onFinish={() => { markOnboarded(); recordQuestEvent("finish-tour"); setTourOpen(false); setWizardOpen(true); }}
        />
      )}
      </Suspense>
    </div>
    </>
  );
}
