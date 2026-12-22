import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import {
  PACK_PERMISSIONS,
  UPDATE_CHANNELS,
  addPackRating,
  checkPackUpdates,
  packsForChannel,
  reviewPack,
  summarizePackRatings,
  verifyPackSignature,
  verifySignedPackToken,
  type PackCategory,
  type PackDefinition,
  type SignedPack,
  type UpdateChannel,
} from "../../../../packages/core/src/marketplace";
import {
  MARKETPLACE_PUBLIC_KEY_JWK,
  builtinMarketplacePacks,
} from "../../../../packages/core/src/marketplace-catalog";
import { dependenciesOf, withDependencies } from "../../../../packages/core/src/packages";
import { contentLang } from "../i18n";
import {
  loadMarketplaceCachePacks,
  loadMarketplacePrefs,
  saveMarketplaceCachePacks,
  saveMarketplacePrefs,
  type MarketplacePrefs,
} from "../marketplaceStore";
import { recordQuestEvent } from "../progress";

const CATEGORY_KEYS: PackCategory[] = ["web", "data", "bots", "games", "automation", "ai", "learning"];

export function MarketplaceDialog({
  t,
  lang,
  project,
  onChangeProject,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  onChangeProject: (next: ProjectIR) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const cl = contentLang(lang);
  const [packs, setPacks] = useState<SignedPack[]>(() => {
    const builtin = builtinMarketplacePacks();
    const builtinIds = new Set(builtin.map((p) => p.id));
    const cached = loadMarketplaceCachePacks().filter((p) => !builtinIds.has(p.id));
    return [...builtin, ...cached];
  });
  const [prefs, setPrefs] = useState<MarketplacePrefs>(() => loadMarketplacePrefs());
  const [verified, setVerified] = useState<Record<string, "verified" | "invalid" | "unsigned" | "checking">>({});
  const [selectedId, setSelectedId] = useState<string>(() => packs[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [cacheSaved, setCacheSaved] = useState(false);
  const [category, setCategory] = useState<PackCategory | "all">("all");

  useEffect(() => {
    setCacheSaved(saveMarketplaceCachePacks(packs));
  }, [packs]);

  useEffect(() => {
    let alive = true;
    (async () => {
      for (const pack of packs) {
        const result = await verifyPackSignature(pack, MARKETPLACE_PUBLIC_KEY_JWK);
        if (!alive) return;
        setVerified((prev) => ({ ...prev, [pack.id]: result }));
      }
    })();
    return () => { alive = false; };
  }, [packs]);

  const updatePrefs = (next: MarketplacePrefs) => {
    setPrefs(next);
    saveMarketplacePrefs(next);
  };
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const available = useMemo(() => packsForChannel(packs, prefs.channel), [packs, prefs.channel]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = category === "all" ? available : available.filter((p) => p.category === category);
    if (!q) return base;
    return base.filter((p) =>
      [p.id, p.version, p.author, p.name.en, p.name.fa, p.desc.en, p.desc.fa, p.category, ...p.tags]
        .some((s) => String(s).toLowerCase().includes(q)),
    );
  }, [available, query, category]);
  const updates = useMemo(() => checkPackUpdates(prefs.installed, packs, prefs.channel), [prefs.installed, packs, prefs.channel]);
  const selected = packs.find((p) => p.id === selectedId) ?? filtered[0] ?? available[0] ?? null;
  const selectedReview = useMemo(() => {
    if (!selected) return null;
    return reviewPack(selected, { signatureValid: verified[selected.id] === "verified" });
  }, [selected, verified]);

  const rate = (pack: SignedPack, stars: number) => {
    const existing = prefs.ratings[pack.id] ?? [];
    const next = addPackRating(existing, stars);
    if (!next) return;
    updatePrefs({ ...prefs, ratings: { ...prefs.ratings, [pack.id]: next } });
    recordQuestEvent("rate-pack");
    flash(t.marketplace.ratedNotice.replace("{pack}", pack.name[cl]).replace("{stars}", String(stars)));
  };

  const install = (pack: SignedPack) => {
    if (verified[pack.id] === "invalid" || verified[pack.id] === "unsigned") {
      flash(t.marketplace.installBlocked);
      return;
    }
    const existing = dependenciesOf(project);
    const merged = withDependencies(project, [...existing, ...pack.dependencies]);
    if (merged !== project) onChangeProject(merged);
    updatePrefs({ ...prefs, installed: { ...prefs.installed, [pack.id]: pack.version } });
    recordQuestEvent("install-pack");
    flash(t.marketplace.installedNotice.replace("{pack}", pack.name[cl]));
  };

  const verifyImport = async () => {
    setImportError("");
    const token = importText.trim();
    if (!token) { setImportError(t.marketplace.errors.empty); return; }
    const result = await verifySignedPackToken(token, MARKETPLACE_PUBLIC_KEY_JWK);
    if (!result.ok) {
      const key = result.error.startsWith("invalid_manifest") ? "invalid_manifest" : result.error;
      setImportError(t.marketplace.errors[key] ?? t.marketplace.errors.invalid_data);
      return;
    }
    const incoming = result.pack;
    setVerified((prev) => ({ ...prev, [incoming.id]: "verified" }));
    setPacks((prev) => {
      const rest = prev.filter((p) => p.id !== incoming.id);
      return [...rest, incoming];
    });
    setSelectedId(incoming.id);
    setImportText("");
    recordQuestEvent("verify-pack");
    flash(t.marketplace.verifyOk.replace("{pack}", incoming.name[cl]));
  };

  const ratingSummary = (pack: PackDefinition) => {
    const local = prefs.ratings[pack.id] ?? [];
    const summary = summarizePackRatings([...(pack.seedRatings ?? []), ...local]);
    const mine = local[0] ?? 0;
    return { ...summary, mine };
  };

  const ratingText = (r: { average: number; count: number }) => {
    if (r.count === 0) return t.marketplace.noRatings;
    return t.marketplace.ratingSummary.replace("{average}", r.average.toFixed(1)).replace("{count}", String(r.count));
  };

  const when = selected?.publishedAt ? new Date(selected.publishedAt).toLocaleDateString(cl === "fa" ? "fa-IR" : "en-US", { year: "numeric", month: "short", day: "numeric" }) : "";

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay marketplace-dialog" role="dialog" aria-modal="true" aria-labelledby="marketplace-title" data-testid="marketplace-dialog">
        <div className="modal-head">
          <div>
            <h2 id="marketplace-title">🛡️ {t.marketplace.title}</h2>
            <p className="muted small">{t.marketplace.subtitle}</p>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="marketplace-close">✕</button>
        </div>

        {notice && <div className="fix-notice inline" role="status" data-testid="marketplace-notice">✨ {notice}</div>}

        <div className="marketplace-toolbar">
          <span className="offline-badge" data-testid="marketplace-offline-badge" data-cache-ready={cacheSaved ? "true" : "false"}>
            📦 {t.marketplace.offlineReady}
          </span>
          <label className="row-gap small">
            <span>{t.marketplace.channelLabel}</span>
            <select
              className="text-input narrow-input"
              value={prefs.channel}
              onChange={(e) => {
                const channel = e.target.value as UpdateChannel;
                updatePrefs({ ...prefs, channel });
                recordQuestEvent("verify-pack");
              }}
              data-testid="marketplace-channel"
              aria-label={t.marketplace.channelLabel}
            >
              {UPDATE_CHANNELS.map((c) => <option key={c} value={c}>{t.marketplace.channels[c]}</option>)}
            </select>
          </label>
          <input
            className="text-input marketplace-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.marketplace.searchPlaceholder}
            aria-label={t.marketplace.searchPlaceholder}
            data-testid="marketplace-search"
          />
        </div>

        <div className="segmented marketplace-cats" role="tablist">
          <button type="button" className={category === "all" ? "active" : ""} onClick={() => setCategory("all")} data-testid="marketplace-cat-all">{t.marketplace.all}</button>
          {CATEGORY_KEYS.map((c) => (
            <button key={c} type="button" className={category === c ? "active" : ""} onClick={() => setCategory(c)} data-testid={`marketplace-cat-${c}`}>
              {t.marketplace.categories[c]}
            </button>
          ))}
        </div>

        <div className="marketplace-layout">
          <div className="marketplace-list" data-testid="marketplace-list">
            {filtered.length === 0 && <p className="muted" data-testid="marketplace-empty">{t.marketplace.noPacks}</p>}
            {filtered.map((pack) => {
              const r = ratingSummary(pack);
              const sig = verified[pack.id] ?? "checking";
              const isInstalled = !!prefs.installed[pack.id];
              const hasUpdate = updates.some((u) => u.pack.id === pack.id);
              return (
                <article
                  key={pack.id}
                  className={`marketplace-pack clay ${selected?.id === pack.id ? "selected" : ""}`}
                  data-testid="marketplace-pack"
                  data-pack-id={pack.id}
                  data-channel={pack.channel ?? "stable"}
                  data-selected={selected?.id === pack.id ? "true" : "false"}
                  onClick={() => setSelectedId(pack.id)}
                >
                  <div className="pack-head">
                    <div>
                      <h3 dir="auto">{pack.name[cl]}</h3>
                      <p className="muted small">
                        {pack.author} · v{pack.version} · {t.marketplace.categories[pack.category]}
                        {pack.channel === "beta" && <span className="pill beta-pill">{t.marketplace.channels.beta}</span>}
                      </p>
                    </div>
                    <span
                      className={`sig-badge ${sig}`}
                      data-testid="pack-signature-badge"
                      data-status={sig}
                      title={pack.id}
                    >
                      {sig === "verified" ? "🔏 " + t.marketplace.verified : sig === "checking" ? "⏳ " + t.marketplace.checking : "⚠ " + t.marketplace.invalidSignature}
                    </span>
                  </div>
                  <p className="pack-desc" dir="auto">{pack.desc[cl]}</p>
                  <div className="pack-perms">
                    {pack.permissions.length === 0 && <span className="muted small">{t.marketplace.noPermissions}</span>}
                    {pack.permissions.map((perm) => {
                      const info = PACK_PERMISSIONS[perm];
                      return (
                        <span key={perm} className={`perm-chip risk-${info?.risk ?? "medium"}`} data-testid="pack-permission" data-permission={perm} data-risk={info?.risk ?? "medium"} title={info ? info.desc[cl] : perm}>
                          {info ? info.name[cl] : perm}
                        </span>
                      );
                    })}
                  </div>
                  {pack.safety && (
                    <p className="pack-safety small" data-testid="pack-safety">🛟 {pack.safety[cl]}</p>
                  )}
                  <div className="pack-meta small muted">
                    <span>{ratingText(r)}</span>
                    {pack.dependencies.length > 0 && <span dir="ltr">{pack.dependencies.join(" · ")}</span>}
                  </div>
                  <div className="pack-rating" role="group" aria-label={t.marketplace.ratingLabel.replace("{pack}", pack.name[cl])}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`star-btn ${r.mine >= star ? "filled" : ""}`}
                        onClick={(e) => { e.stopPropagation(); rate(pack, star); }}
                        aria-label={t.marketplace.rate.replace("{n}", String(star))}
                        aria-pressed={r.mine === star}
                        data-testid={`pack-rate-${pack.id}-${star}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <div className="row-gap pack-actions">
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={(e) => { e.stopPropagation(); setSelectedId(pack.id); }}
                      data-testid={`pack-review-${pack.id}`}
                    >
                      📋 {t.marketplace.review}
                    </button>
                    <button
                      type="button"
                      className={`btn small ${hasUpdate ? "primary" : isInstalled ? "ghost" : "primary"}`}
                      onClick={(e) => { e.stopPropagation(); install(pack); }}
                      data-testid={`pack-install-${pack.id}`}
                    >
                      {hasUpdate
                        ? `⬆ ${t.marketplace.updateTo.replace("{version}", pack.version)}`
                        : isInstalled
                          ? `✓ ${t.marketplace.installed} (v${prefs.installed[pack.id]})`
                          : `⬇ ${t.marketplace.install}`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="marketplace-side clay" data-testid="marketplace-side">
            {selected ? (
              <>
                <h3 dir="auto">{selected.name[cl]}</h3>
                <p className="muted small" dir="auto">{selected.desc[cl]}</p>
                <div className="trust-line">
                  <span className={`sig-badge ${verified[selected.id] ?? "checking"}`} data-testid="marketplace-selected-signature" data-status={verified[selected.id] ?? "checking"}>
                    {t.marketplace.verifiedLabel}: {verified[selected.id] === "verified" ? t.marketplace.verified : verified[selected.id] === "checking" ? t.marketplace.checking : t.marketplace.invalidSignature}
                  </span>
                  {when && <span className="muted small">{when}</span>}
                </div>
                <strong className="small">{t.marketplace.templatesLabel}</strong>
                <p className="small" dir="ltr">{selected.templateIds.join(", ")}</p>
                {selected.dependencies.length > 0 && (
                  <>
                    <strong className="small">{t.marketplace.dependenciesLabel}</strong>
                    <p className="small" dir="ltr">{selected.dependencies.join(", ")}</p>
                  </>
                )}
                {selectedReview && (
                  <div className="review-box" data-testid="review-box" data-ok={selectedReview.ok ? "true" : "false"}>
                    <strong>📋 {t.marketplace.reviewTitle}</strong>
                    <p className="muted small" data-testid="review-summary">{t.marketplace.reviewPassed.replace("{passed}", String(selectedReview.passed)).replace("{total}", String(selectedReview.total))}</p>
                    <ul>
                      {selectedReview.checks.map((check) => (
                        <li key={check.id} data-testid={`review-check-${check.id}`} data-ok={check.ok ? "true" : "false"} className={check.ok ? "ok" : "bad"}>
                          <span aria-hidden="true">{check.ok ? "✓" : "✕"}</span>
                          <div>
                            <strong>{check.title[cl]}</strong>
                            <p className="muted small">{check.detail[cl]}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="muted small">{t.marketplace.noPacks}</p>
            )}
          </aside>
        </div>

        <section className="pack-import clay" aria-labelledby="pack-import-title">
          <h3 id="pack-import-title">🔐 {t.marketplace.packCodeTitle}</h3>
          <p className="muted small">{t.marketplace.packCodeHint}</p>
          <textarea
            className="text-input pack-import-text"
            dir="ltr"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={t.marketplace.packCodePlaceholder}
            data-testid="pack-import-input"
          />
          {importError && <div className="field-error" role="alert" data-testid="pack-import-error">{importError}</div>}
          <div className="modal-actions">
            <span className="muted small">{t.marketplace.packsCount.replace("{count}", String(available.length))}</span>
            <button type="button" className="btn primary small" onClick={verifyImport} disabled={!importText.trim()} data-testid="pack-verify-import">🔍 {t.marketplace.verifyPack}</button>
            <button type="button" className="btn ghost small" onClick={onClose} data-testid="marketplace-close-footer">{t.common.close}</button>
          </div>
        </section>
      </div>
    </div>
  );
}
