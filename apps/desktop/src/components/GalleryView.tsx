import React, { useEffect, useMemo, useRef, useState } from "react";
import { contentLang, type Language } from "../i18n";
import {
  MAX_PUBLISH_BYTES,
  builtInGalleryItems,
  createCommunityItem,
  lineageFor,
  moderationStatus,
  parseCommunityItems,
  parseReportStore,
  rateItem,
  remixProjectFromItem,
  reportItem,
  searchGallery,
  serializeCommunityItems,
  sortGallery,
  summarizeRatings,
  verifyTemplateSignature,
  type GalleryItem,
  type GalleryReportStore,
  type RemixMeta,
  type SignatureVerification,
} from "../../../../packages/core/src/gallery";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import type { ProjectSummary } from "../types";
import { useModalA11y } from "../a11y";

const STORAGE = {
  community: "pythonia.gallery.v1",
  reports: "pythonia.gallery.reports.v1",
  myRatings: "pythonia.gallery.myratings.v1",
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function loadRatings(key: string): Record<string, number> {
  const raw = loadJson<unknown>(key, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5) out[k] = v;
  }
  return out;
}

function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function GalleryView({
  t,
  lang,
  projects,
  getProject,
  onRemix,
}: {
  t: any;
  lang: Language;
  projects: ProjectSummary[];
  getProject: (id: string) => ProjectIR | null;
  onRemix: (project: ProjectIR, meta: RemixMeta) => void;
}) {
  const [community, setCommunity] = useState<GalleryItem[]>(() => {
    try { return parseCommunityItems(localStorage.getItem(STORAGE.community)); } catch { return []; }
  });
  const [myReports, setMyReports] = useState<GalleryReportStore>(() => {
    try { return parseReportStore(localStorage.getItem(STORAGE.reports)); } catch { return {}; }
  });
  const [myRatings, setMyRatings] = useState<Record<string, number>>(() => loadRatings(STORAGE.myRatings));
  const [sigState, setSigState] = useState<Record<string, SignatureVerification>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "official" | "community">("all");
  const [sortBy, setSortBy] = useState<"rating" | "newest" | "name">("rating");
  const [showReported, setShowReported] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const official = useMemo(() => builtInGalleryItems(), []);
  const allItems = useMemo(() => [...official, ...community], [official, community]);

  // Verify official template signatures asynchronously.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, SignatureVerification> = {};
      for (const item of official) {
        if (!item.templateId) continue;
        next[item.id] = await verifyTemplateSignature(item.templateId);
        if (cancelled) return;
      }
      if (!cancelled) setSigState(next);
    })();
    return () => { cancelled = true; };
  }, [official]);

  const items = useMemo(() => {
    let list = allItems;
    if (filter === "official") list = list.filter((i) => i.official);
    else if (filter === "community") list = list.filter((i) => !i.official);
    list = searchGallery(list, query);
    return sortGallery(list, sortBy);
  }, [allItems, filter, query, sortBy]);

  const reportedIds = Object.keys(myReports);
  const visibleItems = showReported ? items : items.filter((it) => !myReports[it.id]);

  const displayRatings = (item: GalleryItem): number[] => {
    const mine = myRatings[item.id];
    return mine ? [...item.ratings, mine] : item.ratings;
  };
  const reportCount = (item: GalleryItem) => item.reports.length + (myReports[item.id] ? 1 : 0);

  const persistCommunity = (next: GalleryItem[]) => {
    setCommunity(next);
    saveJson(STORAGE.community, next.map((it) => ({ ...it })));
  };
  const persistReports = (next: GalleryReportStore) => {
    setMyReports(next);
    saveJson(STORAGE.reports, next);
  };

  const rate = (item: GalleryItem, value: number) => {
    // Keep one rating per user per item locally; the item's own ratings list
    // represents all other ratings.
    const next = { ...myRatings, [item.id]: value };
    setMyRatings(next);
    saveJson(STORAGE.myRatings, next);
  };

  const report = (item: GalleryItem) => {
    if (!item.official) {
      persistCommunity(community.map((c) => (c.id === item.id ? reportItem(c, "Reported by a user") : c)));
    }
    const next = { ...myReports, [item.id]: { reason: "Reported by a user", at: new Date().toISOString() } };
    persistReports(next);
    setNotice(t.gallery.reportedNotice);
  };

  const unreport = (item: GalleryItem) => {
    const next = { ...myReports };
    delete next[item.id];
    persistReports(next);
  };

  const remix = (item: GalleryItem) => {
    const res = remixProjectFromItem(item);
    if (!res) {
      setNotice(t.gallery.remixFailed);
      return;
    }
    onRemix(res.project, res.meta);
  };

  const publishedCount = community.length;

  return (
    <div className="page gallery-page" data-testid="gallery-view">
      <div className="page-head gallery-head">
        <div>
          <h1>{t.gallery.title}</h1>
          <p className="muted page-subtitle">{t.gallery.subtitle}</p>
        </div>
        <button type="button" className="btn primary" onClick={() => setPublishOpen(true)} data-testid="gallery-publish">
          ＋ {t.gallery.publish}
        </button>
      </div>

      {notice && (
        <div className="import-partial-error gallery-notice" role="status" data-testid="gallery-notice">
          {notice}
          <button type="button" className="link-btn small" onClick={() => setNotice("")}>✕</button>
        </div>
      )}

      <div className="gallery-toolbar">
        <div className="search-wrap gallery-search">
          <span className="search-icon" aria-hidden="true">🔍</span>
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.gallery.searchPlaceholder}
            aria-label={t.gallery.searchPlaceholder}
            data-testid="gallery-search"
          />
        </div>
        <div className="filter-row">
          {(["all", "official", "community"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`filter-chip ${filter === f ? "active" : ""}`}
              onClick={() => setFilter(f)}
              data-testid={`gallery-filter-${f}`}
            >
              {f === "all" ? t.gallery.all : f === "official" ? t.gallery.official : t.gallery.community}{f === "community" && publishedCount > 0 ? ` (${publishedCount})` : ""}
            </button>
          ))}
        </div>
        <div className="segmented gallery-sort">
          {(["rating", "newest", "name"] as const).map((s) => (
            <button key={s} type="button" className={sortBy === s ? "active" : ""} onClick={() => setSortBy(s)} data-testid={`gallery-sort-${s}`}>
              {s === "rating" ? t.gallery.sortRating : s === "newest" ? t.gallery.sortNewest : t.gallery.sortName}
            </button>
          ))}
        </div>
        {reportedIds.length > 0 && (
          <button type="button" className="btn ghost small" onClick={() => setShowReported((v) => !v)} data-testid="gallery-toggle-reported">
            {showReported ? t.gallery.hideReported : t.gallery.showReported.replace("{n}", String(reportedIds.length))}
          </button>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="empty-state clay" data-testid="gallery-empty">
          <span className="empty-emoji" aria-hidden="true">🖼️</span>
          <p>{query.trim() ? t.gallery.noItems : t.gallery.noProjects}</p>
        </div>
      ) : (
        <div className="gallery-grid" data-testid="gallery-grid">
          {visibleItems.map((item) => {
            const isReported = !!myReports[item.id];
            const flagged = reportCount(item) >= 2;
            const sig = item.official && item.templateId ? sigState[item.id] : undefined;
            const rating = summarizeRatings(displayRatings(item));
            const mine = myRatings[item.id];
            const chain = lineageFor(item, allItems);
            return (
              <article
                key={item.id}
                className={`gallery-card clay ${flagged ? "flagged" : ""} ${isReported ? "reported" : ""}`}
                data-testid={`gallery-card-${item.id}`}
                data-id={item.id}
              >
                <div className="gallery-card-top">
                  <div className="gallery-title-wrap">
                    <h3>{item.title[contentLang(lang)]}</h3>
                    <p className="muted small">{t.gallery.publishedBy.replace("{author}", item.author)}</p>
                  </div>
                  {item.official ? (
                    <span
                      className={`sig-badge ${sig?.status ?? "verifying"}`}
                      data-testid={`gallery-sig-${item.id}`}
                      data-status={sig?.status ?? "verifying"}
                      title={sig?.status === "verified" ? t.gallery.verified : sig?.status === "invalid" ? t.gallery.invalidSignature : t.gallery.verifying}
                    >
                      {sig?.status === "verified" ? "🔏" : sig?.status === "invalid" ? "⚠️" : "⏳"}{" "}
                      {sig?.status === "verified" ? t.gallery.signed : sig?.status === "invalid" ? t.gallery.invalidSignature : t.gallery.verifying}
                    </span>
                  ) : (
                    <span className="sig-badge community" data-testid="gallery-community-badge">👥 {t.gallery.communityBadge}</span>
                  )}
                </div>

                <p className="gallery-desc">{item.desc[contentLang(lang)]}</p>

                {chain.length > 1 && (
                  <p className="gallery-lineage" data-testid="gallery-lineage">
                    🍴 {t.gallery.remixOf.replace("{name}", chain[chain.length - 2])}
                  </p>
                )}
                {flagged && <p className="gallery-flagged">⚠️ {t.gallery.flagged}</p>}

                <div className="gallery-tags">
                  {item.tags.slice(0, 5).map((tag) => <span key={tag} className="tag">{tag}</span>)}
                </div>

                <div className="gallery-rating-row">
                  <div className="stars" role="group" aria-label={t.gallery.rateStar.replace("{n}", "1-5")}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`star-btn ${mine && mine >= n ? "active" : ""}`}
                        aria-label={t.gallery.rateStar.replace("{n}", String(n))}
                        aria-pressed={mine === n}
                        onClick={() => rate(item, n)}
                        data-testid={`rate-${item.id}-${n}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <span className="muted small" data-testid="gallery-rating-summary">
                    {rating.count > 0
                      ? t.gallery.ratingSummary.replace("{average}", rating.average.toFixed(1)).replace("{count}", String(rating.count))
                      : t.gallery.noRatings}
                  </span>
                </div>

                <div className="gallery-actions">
                  <button type="button" className="btn primary small" onClick={() => remix(item)} data-testid={`remix-${item.id}`}>
                    🍴 {t.gallery.remix}
                  </button>
                  {isReported ? (
                    <button type="button" className="btn ghost small" onClick={() => unreport(item)}>{t.gallery.unreport}</button>
                  ) : (
                    <button type="button" className="btn ghost small report-btn" onClick={() => report(item)} data-testid={`report-${item.id}`}>
                      🚩 {t.gallery.report}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {publishOpen && (
        <PublishDialog
          t={t}
          lang={lang}
          projects={projects}
          getProject={getProject}
          onClose={() => setPublishOpen(false)}
          onPublished={(item) => {
            const next = [item, ...community];
            persistCommunity(next);
            setPublishOpen(false);
            setNotice(t.gallery.publishSuccess);
          }}
        />
      )}
    </div>
  );
}

function PublishDialog({
  t,
  lang,
  projects,
  getProject,
  onClose,
  onPublished,
}: {
  t: any;
  lang: Language;
  projects: ProjectSummary[];
  getProject: (id: string) => ProjectIR | null;
  onClose: () => void;
  onPublished: (item: GalleryItem) => void;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [title, setTitle] = useState(projects[0]?.name ?? "");
  const [desc, setDesc] = useState("");
  const [author, setAuthor] = useState("");
  const [tags, setTags] = useState("");
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLFormElement>(null);
  useModalA11y(dialogRef, onClose);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const summary = projects.find((p) => p.id === projectId);
    const project = summary ? getProject(projectId) : null;
    if (!project) {
      setError(t.gallery.remixFailed);
      return;
    }
    try {
      const item = createCommunityItem({
        project,
        titleEn: title || summary!.name,
        descEn: desc,
        author: author || "Community member",
        tags: tags.split(",").map((x) => x.trim()).filter(Boolean),
        parentId: summary!.remixOfId,
        rootId: summary!.rootId ?? summary!.remixOfId,
      });
      onPublished(item);
    } catch (err) {
      setError(String((err as Error)?.message ?? err));
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form ref={dialogRef} className="modal clay publish-dialog" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="publish-title" data-testid="publish-dialog">
        <div className="modal-head">
          <div>
            <h2 id="publish-title">{t.gallery.publishTitle}</h2>
            <p className="muted">{t.gallery.publishSubtitle}</p>
          </div>
          <button type="button" className="icon-btn" aria-label={t.gallery.close} onClick={onClose} data-testid="publish-close">✕</button>
        </div>
        {projects.length === 0 ? (
          <div className="empty-state clay">
            <span className="empty-emoji" aria-hidden="true">🧸</span>
            <p>{t.gallery.noProjects}</p>
          </div>
        ) : (
          <>
            <label className="field-label" htmlFor="pub-project">{t.gallery.projectLabel}</label>
            <select
              id="pub-project"
              className="text-input"
              value={projectId}
              data-testid="publish-project"
              onChange={(e) => {
                setProjectId(e.target.value);
                const s = projects.find((p) => p.id === e.target.value);
                if (s && !title) setTitle(s.name);
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.remixOfTitle ? ` · ↳ ${p.remixOfTitle}` : ""}</option>
              ))}
            </select>
            <label className="field-label" htmlFor="pub-title">{t.gallery.titleLabel}</label>
            <input id="pub-title" className="text-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.gallery.titlePlaceholder} data-testid="publish-title-input" dir="auto" />
            <label className="field-label" htmlFor="pub-desc">{t.gallery.descLabel}</label>
            <textarea id="pub-desc" className="text-input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t.gallery.descPlaceholder} data-testid="publish-desc" dir="auto" />
            <div className="publish-two">
              <div>
                <label className="field-label" htmlFor="pub-author">{t.gallery.authorLabel}</label>
                <input id="pub-author" className="text-input" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder={t.gallery.authorPlaceholder} data-testid="publish-author" dir="auto" />
              </div>
              <div>
                <label className="field-label" htmlFor="pub-tags">{t.gallery.tagsLabel}</label>
                <input id="pub-tags" className="text-input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t.gallery.tagsPlaceholder} data-testid="publish-tags" dir="auto" />
              </div>
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={onClose}>{t.gallery.cancel}</button>
              <button type="submit" className="btn primary" data-testid="publish-submit">＋ {t.gallery.publishSubmit}</button>
            </div>
          </>
        )}
        {projects.length === 0 && (
          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={onClose}>{t.gallery.close}</button>
          </div>
        )}
      </form>
    </div>
  );
}
