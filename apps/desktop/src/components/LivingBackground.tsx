import React from "react";

/** Soft drifting pastel orbs behind the studio — transform-only for 60fps. */
export function LivingBackground() {
  return (
    <div className="living-bg" aria-hidden="true" data-testid="living-bg">
      <span className="orb orb-a" />
      <span className="orb orb-b" />
      <span className="orb orb-c" />
      <span className="orb orb-d" />
    </div>
  );
}
