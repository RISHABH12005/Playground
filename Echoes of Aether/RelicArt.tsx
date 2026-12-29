import React from 'react';
import {RelicCatalogEntry} from './constants';

export function RelicMedalSvg({
  motif,
  era,
  found,
  size = 44,
}: {
  motif: RelicCatalogEntry['motif'];
  era: RelicCatalogEntry['era'];
  found: boolean;
  size?: number;
}) {
  const primary = !found
    ? '#475569'
    : era === 'present'
      ? '#22d3ee'
      : era === 'past'
        ? '#f59e0b'
        : '#fde68a';
  const secondary = !found
    ? '#1e293b'
    : era === 'present'
      ? '#0e7490'
      : era === 'past'
        ? '#92400e'
        : '#22d3ee';
  const glow = !found
    ? 'none'
    : era === 'present'
      ? 'drop-shadow(0 0 8px rgba(34,211,238,0.65))'
      : 'drop-shadow(0 0 8px rgba(245,158,11,0.65))';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      style={{filter: glow}}
      className="shrink-0">
      {/* Outer beveled medallion frame */}
      <circle
        cx="24"
        cy="24"
        r="21"
        fill={found ? '#0f172a' : '#090d16'}
        stroke={primary}
        strokeWidth={found ? '2.2' : '1.4'}
        strokeDasharray={found ? undefined : '4 3'}
      />
      <circle
        cx="24"
        cy="24"
        r="16.5"
        fill={secondary}
        fillOpacity={found ? '0.28' : '0.18'}
        stroke={primary}
        strokeWidth="0.9"
        strokeOpacity="0.6"
      />
      {/* Motif artwork */}
      {!found ? (
        <path
          d="M24 14 L29 22 L24 34 L19 22 Z"
          fill="#1e293b"
          stroke="#475569"
          strokeWidth="1.5"
        />
      ) : motif === 'leaf' ? (
        <path
          d="M15 33 C15 20, 25 14, 34 14 C33 24, 27 33, 15 33 Z M16 32 L30 18"
          fill={primary}
          fillOpacity="0.35"
          stroke={primary}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : motif === 'sun' ? (
        <g stroke={primary} strokeWidth="2" strokeLinecap="round">
          <circle cx="24" cy="24" r="6" fill={primary} fillOpacity="0.45" />
          <path d="M24 11 V14 M24 34 V37 M11 24 H14 M34 24 H37 M15 15 L17 17 M31 31 L33 33 M33 15 L31 17 M17 31 L15 33" />
        </g>
      ) : motif === 'owl' ? (
        <g stroke={primary} strokeWidth="1.8" strokeLinejoin="round">
          <path
            d="M16 15 L20 19 H28 L32 15 V26 C32 31, 28 34, 24 34 C20 34, 16 31, 16 26 Z"
            fill={primary}
            fillOpacity="0.28"
          />
          <circle cx="20.5" cy="23.5" r="2" fill={primary} />
          <circle cx="27.5" cy="23.5" r="2" fill={primary} />
          <path d="M24 25 L22.5 27.5 H25.5 Z" fill="#fef3c7" stroke="none" />
        </g>
      ) : motif === 'bell' ? (
        <path
          d="M24 13 C18 13 17 19 16 26 L13 30 H35 L32 26 C31 19 30 13 24 13 Z M21 30 A3 3 0 0 0 27 30"
          fill={primary}
          fillOpacity="0.3"
          stroke={primary}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      ) : motif === 'eye' ? (
        <g stroke={primary} strokeWidth="2">
          <path
            d="M11 24 Q24 12 37 24 Q24 36 11 24 Z"
            fill={primary}
            fillOpacity="0.22"
          />
          <circle cx="24" cy="24" r="5" fill={primary} />
          <circle cx="24" cy="24" r="2" fill="#0f172a" />
        </g>
      ) : motif === 'hourglass' ? (
        <path
          d="M16 13 H32 M16 35 H32 M18 13 C18 20 23 23 24 24 C25 23 30 20 30 13 M18 35 C18 28 23 25 24 24 C25 25 30 28 30 35"
          fill={primary}
          fillOpacity="0.28"
          stroke={primary}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : motif === 'shard' ? (
        <path
          d="M24 10 L32 21 L27 37 L21 37 L16 21 Z M24 10 V37"
          fill={primary}
          fillOpacity="0.38"
          stroke={primary}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      ) : motif === 'lantern' ? (
        <g stroke={primary} strokeWidth="1.9">
          <path d="M20 14 H28 M18 18 H30 L28 33 H20 Z" fill={primary} fillOpacity="0.28" />
          <circle cx="24" cy="25" r="3" fill="#fef3c7" stroke="none" />
          <path d="M22 14 C22 11 26 11 26 14" strokeLinecap="round" />
        </g>
      ) : motif === 'prism' ? (
        <g stroke={primary} strokeWidth="2" strokeLinejoin="round">
          <path d="M24 12 L35 33 H13 Z" fill={primary} fillOpacity="0.32" />
          <path d="M18 27 L30 21" stroke="#fef3c7" strokeWidth="1.4" />
        </g>
      ) : motif === 'feather' ? (
        <path
          d="M33 13 C24 13 17 20 15 35 C22 33 32 27 33 13 Z M14 36 L27 21"
          fill={primary}
          fillOpacity="0.35"
          stroke={primary}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : motif === 'compass' ? (
        <g stroke={primary} strokeWidth="1.8">
          <circle cx="24" cy="24" r="10" fill={primary} fillOpacity="0.16" />
          <path d="M24 14 L27 24 L24 34 L21 24 Z" fill={primary} />
        </g>
      ) : motif === 'storm' ? (
        <path
          d="M27 11 L16 25 H24 L21 37 L33 22 H24.5 Z"
          fill={primary}
          fillOpacity="0.6"
          stroke="#fef3c7"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      ) : motif === 'crown' ? (
        <path
          d="M13 32 L15 17 L21 23 L24 13 L27 23 L33 17 L35 32 Z"
          fill={primary}
          fillOpacity="0.45"
          stroke={primary}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ) : motif === 'key' ? (
        <g stroke={primary} strokeWidth="2.1" strokeLinecap="round">
          <circle cx="19" cy="24" r="5" fill={primary} fillOpacity="0.25" />
          <path d="M24 24 H36 M32 24 V29 M36 24 V28" />
        </g>
      ) : (
        <path
          d="M24 10 L27.5 20.5 L38 24 L27.5 27.5 L24 38 L20.5 27.5 L10 24 L20.5 20.5 Z"
          fill={primary}
          fillOpacity="0.65"
          stroke="#fef3c7"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
