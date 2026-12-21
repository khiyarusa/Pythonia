import React, { useRef, useState } from "react";
import { Mascot } from "./Mascot";
import { useModalA11y } from "../a11y";

const SLIDE_KEYS = ["s1", "s2", "s3"] as const;
const MOODS = ["wave", "happy", "celebrate"] as const;

export function Tour({
  t,
  onSkip,
  onFinish,
}: {
  t: any;
  onSkip: () => void;
  onFinish: () => void;
}) {
  const [i, setI] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onSkip);
  const key = SLIDE_KEYS[i];
  const slide = t.tour.slides[key];
  const last = i === SLIDE_KEYS.length - 1;

  return (
    <div className="modal-backdrop" role="presentation">
      <div ref={dialogRef} className="modal clay tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" data-testid="tour">
        <div className="modal-head">
          <span className="pill">{t.tour.logo}</span>
          <button className="link-btn" onClick={onSkip} data-testid="tour-skip">{t.tour.skip}</button>
        </div>
        <div className="tour-body">
          <Mascot mood={MOODS[i]} size={200} />
          <div className="tour-copy">
            <p className="muted small">{t.tour.stepOf.replace("{n}", String(i + 1)).replace("{total}", String(SLIDE_KEYS.length))}</p>
            <h2 id="tour-title">{slide.title}</h2>
            <p className="tour-text" dir="auto">{slide.body}</p>
          </div>
        </div>
        <div className="tour-foot">
          <div className="dots" aria-hidden="true">
            {SLIDE_KEYS.map((_, n) => <span key={n} className={`dot ${n === i ? "active" : ""}`} />)}
          </div>
          <div className="modal-actions">
            {i > 0 && <button className="btn ghost" onClick={() => setI(i - 1)}>{t.tour.back}</button>}
            {!last ? (
              <button className="btn primary" data-testid="tour-next" onClick={() => setI(i + 1)}>{t.tour.next}</button>
            ) : (
              <button className="btn primary" data-testid="tour-finish" onClick={onFinish}>{t.tour.finish}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
