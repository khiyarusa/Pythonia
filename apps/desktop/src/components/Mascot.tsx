import React from "react";
import type { MascotMood } from "../types";

export function Mascot({
  mood = "happy",
  message,
  size = 220,
  className = "",
}: {
  mood?: MascotMood;
  message?: string;
  size?: number;
  className?: string;
}) {
  const closedEyes = mood === "sleep" || mood === "celebrate";
  const frown = mood === "sad";
  return (
    <div className={`mascot-wrap ${className}`}>
      <svg
        className={`mascot mood-${mood}`}
        viewBox="0 0 200 180"
        style={{ width: `min(${size}px, 46vw)` }}
        role="img"
        aria-label={message ?? `Pip the mascot feels ${mood}`}
      >
        <ellipse cx="100" cy="164" rx="58" ry="9" fill="rgba(45,36,56,0.12)" />
        {mood === "celebrate" && (
          <g className="sparkles" aria-hidden="true">
            <path d="M22 44l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="var(--sun)" />
            <path d="M176 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--io)" />
            <circle cx="182" cy="96" r="5" fill="var(--mint)" />
            <circle cx="16" cy="106" r="4" fill="var(--brand)" />
          </g>
        )}
        {/* body blob */}
        <path
          d="M100 20c42 0 68 28 68 68 0 38-26 62-68 62s-68-24-68-62c0-40 26-68 68-68Z"
          fill="var(--brand-soft)"
          stroke="var(--brand)"
          strokeWidth="4.5"
        />
        {/* little leaf/sprout */}
        <path d="M100 20c2-10 9-15 17-15" fill="none" stroke="var(--mint)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="120" cy="5" r="7" fill="var(--mint)" />
        {/* eyes */}
        {closedEyes ? (
          <>
            <path d="M70 82c5 -7 15 -7 20 0" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
            <path d="M110 82c5 -7 15 -7 20 0" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="79" cy="82" r={mood === "think" ? 7 : 9} fill="var(--ink)" />
            <circle cx="121" cy="82" r={mood === "think" ? 7 : 9} fill="var(--ink)" />
            <circle cx="82" cy="79" r="3" fill="#fff" />
            <circle cx="124" cy="79" r="3" fill="#fff" />
          </>
        )}
        {/* cheeks */}
        <circle cx="62" cy="102" r="8" fill="#ff9fc7" opacity="0.7" />
        <circle cx="138" cy="102" r="8" fill="#ff9fc7" opacity="0.7" />
        {/* mouth */}
        {frown ? (
          <path d="M86 116c8-9 20-9 28 0" fill="none" stroke="var(--ink)" strokeWidth="4.5" strokeLinecap="round" />
        ) : mood === "think" ? (
          <circle cx="100" cy="112" r="5" fill="none" stroke="var(--ink)" strokeWidth="4" />
        ) : mood === "sleep" ? (
          <path d="M92 110c4 3 12 3 16 0" fill="none" stroke="var(--ink)" strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <path
            d={mood === "celebrate" ? "M80 104c8 16 32 16 40 0z" : "M84 106c8 11 24 11 32 0"}
            fill={mood === "celebrate" ? "var(--ink)" : "none"}
            stroke="var(--ink)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {/* waving arm */}
        {mood === "wave" && (
          <g className="wave-arm">
            <path d="M160 112c16-6 24-18 22-32" fill="none" stroke="var(--brand)" strokeWidth="8" strokeLinecap="round" />
            <circle cx="183" cy="76" r="9" fill="var(--brand-soft)" stroke="var(--brand)" strokeWidth="4.5" />
          </g>
        )}
        {mood === "sleep" && (
          <g className="zzz" fill="var(--ink-soft)" fontSize="18" fontWeight="800">
            <text x="156" y="46">z</text>
            <text x="170" y="32" fontSize="14">z</text>
          </g>
        )}
      </svg>
      {message && (
        <p className="mascot-bubble clay" dir="auto">
          {message}
        </p>
      )}
    </div>
  );
}
