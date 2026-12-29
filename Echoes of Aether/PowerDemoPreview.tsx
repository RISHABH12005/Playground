import React, {useEffect, useRef, useState} from 'react';

export type PowerDemoKind = 'shift' | 'strike' | 'dash' | 'pulse';

/**
 * Compact clickable live SVG mini-demonstration stage for each of the 4 Core Powers.
 * Loops gently on a smooth CSS/SVG timeline and replays cleanly on tap/click.
 */
export function PowerDemoPreview({kind}: {kind: PowerDemoKind}) {
  const [tick, setTick] = useState(0);
  const [activeBurst, setActiveBurst] = useState(false);
  const burstTimerRef = useRef<number | null>(null);

  // Smooth looping animation driver (low-overhead discrete step inside modal only)
  useEffect(() => {
    const stepMs = 45;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 60);
    }, stepMs);
    return () => {
      window.clearInterval(id);
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerReplay = () => {
    setTick(0);
    setActiveBurst(true);
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      burstTimerRef.current = null;
      setActiveBurst(false);
    }, 260);
  };

  // Normalized loop progress 0..1 (~2.7s cycle)
  const p = tick / 60;

  if (kind === 'shift') {
    const isPast = p >= 0.42 && p < 0.88;
    const ringT = isPast
      ? Math.min(1, (p - 0.42) / 0.24)
      : p >= 0.88
        ? Math.min(1, (p - 0.88) / 0.12)
        : 0;
    const bg = isPast ? '#1e1629' : '#101f23';
    const accent = isPast ? '#d69d52' : '#56b8b0';
    return (
      <button
        type="button"
        onClick={triggerReplay}
        title="Click to replay Echo Shift demo"
        className={`relative w-full h-[64px] rounded-md overflow-hidden border transition-colors cursor-pointer shrink-0 ${
          activeBurst ? 'border-[#e6cc96]' : 'border-[#c9a25e]/35 hover:border-[#c9a25e]/70'
        }`}
        style={{backgroundColor: bg}}>
        <svg viewBox="0 0 180 64" className="w-full h-full block" aria-hidden="true">
          {/* Sky mood tint */}
          <rect width="180" height="64" fill={bg} />
          {/* Left solid platform */}
          <rect x="8" y="46" width="52" height="14" rx="2" fill={isPast ? '#45352d' : '#2a3938'} />
          <rect x="8" y="46" width="52" height="2" fill={accent} fillOpacity="0.8" />
          {/* Past-only bridge in middle */}
          <rect
            x="66"
            y="42"
            width="48"
            height="10"
            rx="2"
            fill={isPast ? '#855c35' : 'none'}
            stroke="#d69d52"
            strokeWidth={isPast ? 1.2 : 1}
            strokeDasharray={isPast ? 'none' : '3 3'}
            opacity={isPast ? 1 : 0.45}
          />
          {/* Right solid platform */}
          <rect x="120" y="46" width="52" height="14" rx="2" fill={isPast ? '#45352d' : '#2a3938'} />
          <rect x="120" y="46" width="52" height="2" fill={accent} fillOpacity="0.8" />
          {/* Expanding timeline shockwave */}
          {ringT > 0 && ringT < 1 && (
            <circle
              cx="90"
              cy="30"
              r={4 + ringT * 58}
              fill="none"
              stroke={accent}
              strokeWidth={2.2 * (1 - ringT)}
              opacity={1 - ringT}
            />
          )}
          {/* Guardian silhouette hopping across bridge */}
          <g transform={`translate(${54 + Math.min(1, p * 1.15) * 62}, ${30 - Math.sin(Math.min(1, p * 1.15) * Math.PI) * 10})`}>
            <circle cx="0" cy="-6" r="4" fill="#ede4cf" />
            <path d="M-4 0h8l-1 13h-6z" fill="#2b3844" stroke={accent} strokeWidth="0.9" />
            <path d="M-4 1Q-11 4-13 9" stroke={accent} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
          {/* Era pill */}
          <text x="172" y="13" textAnchor="end" fontSize="8" fontWeight="700" fill={accent} letterSpacing="0.8">
            {isPast ? 'PAST' : 'PRESENT'}
          </text>
          <text x="8" y="13" fontSize="7" fill="#b8b1a0" opacity="0.8">
            Click to replay
          </text>
        </svg>
      </button>
    );
  }

  if (kind === 'strike') {
    const slashActive = p >= 0.3 && p <= 0.56;
    const slashT = slashActive ? (p - 0.3) / 0.26 : 0;
    const hitSpark = p >= 0.38 && p <= 0.65;
    const sparkT = hitSpark ? (p - 0.38) / 0.27 : 0;
    return (
      <button
        type="button"
        onClick={triggerReplay}
        title="Click to replay Strike demo"
        className={`relative w-full h-[64px] rounded-md overflow-hidden border bg-[#0d191b] transition-colors cursor-pointer shrink-0 ${
          activeBurst ? 'border-[#9ad0ac]' : 'border-[#56b8b0]/35 hover:border-[#56b8b0]/75'
        }`}>
        <svg viewBox="0 0 180 64" className="w-full h-full block" aria-hidden="true">
          <rect x="8" y="48" width="164" height="12" rx="2" fill="#1b2b2c" />
          <rect x="8" y="48" width="164" height="2" fill="#56b8b0" fillOpacity="0.65" />
          {/* Guardian silhouette */}
          <g transform={`translate(${66 + (slashActive ? 8 : 0)}, 34)`}>
            <circle cx="0" cy="-6" r="4" fill="#ede4cf" />
            <path d="M-4 0h8l-1 13h-6z" fill="#2b3844" stroke="#56b8b0" strokeWidth="0.9" />
            <path d="M-4 1Q-10 5-11 10" stroke="#56b8b0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
          {/* Blade slash crescent attached to guardian */}
          {slashActive && (
            <path
              d="M 80 15 A 20 20 0 0 1 80 49"
              fill="none"
              stroke="#9ad0ac"
              strokeWidth={4 * (1 - slashT * 0.7)}
              strokeLinecap="round"
              opacity={1 - slashT}
            />
          )}
          {/* Target shadow stalker */}
          <g transform={`translate(${116 + (hitSpark ? Math.sin(sparkT * 18) * 3 : 0)}, 37)`}>
            <rect x="-10" y="-4" width="20" height="14" rx="5" fill={hitSpark ? '#e5c8c8' : '#2a1c28'} stroke="#c9505c" strokeWidth="1" />
            <circle cx="-4" cy="1" r="1.5" fill="#f06e78" />
          </g>
          {/* +14 Energy Spark */}
          {hitSpark && (
            <g opacity={1 - sparkT}>
              <circle cx="106" cy="30" r={3 + sparkT * 10} fill="none" stroke="#9ad0ac" strokeWidth="1.4" />
              <text x="116" y={24 - sparkT * 10} textAnchor="middle" fontSize="9" fontWeight="700" fill="#9ad0ac">
                +14
              </text>
            </g>
          )}
          <text x="8" y="13" fontSize="7" fill="#b8b1a0" opacity="0.8">
            Click to replay
          </text>
        </svg>
      </button>
    );
  }

  if (kind === 'dash') {
    const dashActive = p >= 0.28 && p <= 0.62;
    const dT = dashActive ? (p - 0.28) / 0.34 : p > 0.62 ? 1 : 0;
    const heroX = 34 + dT * 108;
    return (
      <button
        type="button"
        onClick={triggerReplay}
        title="Click to replay Phase Dash demo"
        className={`relative w-full h-[64px] rounded-md overflow-hidden border bg-[#141020] transition-colors cursor-pointer shrink-0 ${
          activeBurst ? 'border-[#cabae0]' : 'border-[#8e78a8]/40 hover:border-[#b4a0cc]/80'
        }`}>
        <svg viewBox="0 0 180 64" className="w-full h-full block" aria-hidden="true">
          <rect x="8" y="48" width="164" height="12" rx="2" fill="#231c32" />
          <rect x="8" y="48" width="164" height="2" fill="#9e8bb8" fillOpacity="0.65" />
          {/* Incoming orb showing invulnerability dodge */}
          <circle cx={146 - p * 120} cy="34" r="4" fill="#c9505c" opacity={p < 0.85 ? 0.9 : 0} />
          {/* Afterimage blur trail */}
          {dashActive &&
            [0.12, 0.24, 0.36].map((lag, idx) => {
              const gx = 34 + Math.max(0, dT - lag) * 108;
              return (
                <g key={idx} transform={`translate(${gx}, 34)`} opacity={0.18 + (2 - idx) * 0.14}>
                  <circle cx="0" cy="-6" r="4" fill="#cabae0" />
                  <path d="M-4 0h8l-1 13h-6z" fill="#8e78a8" />
                </g>
              );
            })}
          {/* Speed lines */}
          {dashActive && (
            <g stroke="#cabae0" strokeWidth="1.2" opacity="0.65" strokeLinecap="round">
              <line x1={heroX - 30} y1="26" x2={heroX - 10} y2="26" />
              <line x1={heroX - 36} y1="35" x2={heroX - 12} y2="35" />
            </g>
          )}
          {/* Guardian silhouette */}
          <g transform={`translate(${heroX}, 34)`}>
            <circle cx="0" cy="-6" r="4" fill="#ede4cf" />
            <path d="M-4 0h8l-1 13h-6z" fill="#2b3844" stroke="#cabae0" strokeWidth="1" />
            <path d="M-4 1Q-13 2-17 6" stroke="#cabae0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
          <text x="172" y="13" textAnchor="end" fontSize="8" fontWeight="700" fill="#cabae0">
            I-FRAMES
          </text>
          <text x="8" y="13" fontSize="7" fill="#b8b1a0" opacity="0.8">
            Click to replay
          </text>
        </svg>
      </button>
    );
  }

  // Pulse demo: expanding wave shattering a sentinel's shield
  const pulseActive = p >= 0.25 && p <= 0.72;
  const pt = pulseActive ? (p - 0.25) / 0.47 : 0;
  const broken = p >= 0.48 && p < 0.94;
  return (
    <button
      type="button"
      onClick={triggerReplay}
      title="Click to replay Aether Pulse demo"
      className={`relative w-full h-[64px] rounded-md overflow-hidden border bg-[#0e1920] transition-colors cursor-pointer shrink-0 ${
        activeBurst ? 'border-[#a8d8d4]' : 'border-[#56b8b0]/40 hover:border-[#88c4be]/80'
      }`}>
      <svg viewBox="0 0 180 64" className="w-full h-full block" aria-hidden="true">
        <rect x="8" y="48" width="164" height="12" rx="2" fill="#182a30" />
        <rect x="8" y="48" width="164" height="2" fill="#56b8b0" fillOpacity="0.65" />
        {/* Guardian */}
        <g transform="translate(52, 34)">
          <circle cx="0" cy="-6" r="4" fill="#ede4cf" />
          <path d="M-4 0h8l-1 13h-6z" fill="#2b3844" stroke="#56b8b0" strokeWidth="1" />
        </g>
        {/* Expanding pulse ring */}
        {pulseActive && (
          <circle
            cx="56"
            cy="33"
            r={6 + pt * 72}
            fill="none"
            stroke="#88c4be"
            strokeWidth={3.2 * (1 - pt * 0.75)}
            opacity={1 - pt}
          />
        )}
        {/* Traveling pulse orb */}
        {pulseActive && (
          <circle cx={56 + pt * 66} cy="33" r="4.5" fill="#d9eee9" stroke="#56b8b0" strokeWidth="1.5" />
        )}
        {/* Sentinel + Shield */}
        <g transform="translate(128, 30)">
          <rect x="-8" y="-6" width="16" height="23" rx="3" fill="#2a2d3d" stroke="#c9a25e" strokeWidth="1" />
          {!broken ? (
            <path d="M -14 -8 A 14 18 0 0 0 -14 18" fill="none" stroke="#c9a25e" strokeWidth="2.8" strokeLinecap="round" />
          ) : (
            <g stroke="#c9a25e" strokeWidth="1.6" opacity={Math.max(0, 1 - (p - 0.48) * 2.2)}>
              <line x1="-15" y1="-2" x2="-23" y2="-9" />
              <line x1="-16" y1="6" x2="-26" y2="9" />
              <line x1="-14" y1="14" x2="-22" y2="20" />
            </g>
          )}
        </g>
        {broken && (
          <text x="128" y="14" textAnchor="middle" fontSize="8" fontWeight="700" fill="#a8d8d4">
            SHIELD BROKEN
          </text>
        )}
        <text x="8" y="13" fontSize="7" fill="#b8b1a0" opacity="0.8">
          Click to replay
        </text>
      </svg>
    </button>
  );
}
