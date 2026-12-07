'use client';

import React from 'react';

export type ChannelSymbolKey =
  | 'police'
  | 'woman'
  | 'megaphone'
  | 'medical'
  | 'fire'
  | 'bulb';

export function Channel3DSymbol({ symbol }: { symbol: ChannelSymbolKey }) {
  switch (symbol) {
    case 'police':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pm-uniform" x1="10" y1="28" x2="38" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1B398C" />
              <stop offset="100%" stopColor="#1E40AF" />
            </linearGradient>
            <linearGradient id="pm-skin" x1="18" y1="18" x2="30" y2="31" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5C9A6" />
              <stop offset="100%" stopColor="#D79A70" />
            </linearGradient>
            <linearGradient id="pm-cap" x1="12" y1="7" x2="36" y2="21" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2345A3" />
              <stop offset="55%" stopColor="#0D2873" />
              <stop offset="100%" stopColor="#1E40AF" />
            </linearGradient>
            <linearGradient id="pm-visor" x1="15" y1="18" x2="33" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="50%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id="pm-badge" x1="21" y1="10" x2="27" y2="17" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          {/* Neck shadow & collar */}
          <rect x="20.5" y="27" width="7" height="6" rx="3" fill="#C4845B" />

          {/* Uniform shoulders */}
          <path
            d="M9.5 41.5C9.5 34.8 15.2 31 24 31C32.8 31 38.5 34.8 38.5 41.5C38.5 42.6 37.6 43.5 36.5 43.5H11.5C10.4 43.5 9.5 42.6 9.5 41.5Z"
            fill="url(#pm-uniform)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="0.9"
          />
          {/* Crisp shirt collar & tie */}
          <path d="M18.5 31L24 36.5L29.5 31H18.5Z" fill="#E2E8F0" />
          <path d="M22.5 34.5L24 33L25.5 34.5L24.8 43.5H23.2L22.5 34.5Z" fill="#1E40AF" />
          {/* Epaulettes */}
          <rect x="11.5" y="33.5" width="5" height="2" rx="1" transform="rotate(-14 11.5 33.5)" fill="#22C55E" />
          <rect x="31.8" y="32.3" width="5" height="2" rx="1" transform="rotate(14 31.8 32.3)" fill="#22C55E" />

          {/* Clean stylized head */}
          <path
            d="M16.2 19.5H31.8V23.2C31.8 27.6 28.4 30.8 24 30.8C19.6 30.8 16.2 27.6 16.2 23.2V19.5Z"
            fill="url(#pm-skin)"
          />
          {/* Subtle ear depth */}
          <circle cx="15.8" cy="23" r="1.7" fill="#D5956B" />
          <circle cx="32.2" cy="23" r="1.7" fill="#CE8B60" />

          {/* Peaked cap crown */}
          <path
            d="M11.5 13.5C11.5 9.5 17 7 24 7C31 7 36.5 9.5 36.5 13.5L34.5 19H13.5L11.5 13.5Z"
            fill="url(#pm-cap)"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="0.8"
          />
          {/* Cap band */}
          <rect x="14" y="16.5" width="20" height="2.8" rx="1" fill="#1E40AF" />
          <rect x="14.5" y="16.5" width="19" height="0.9" fill="#22C55E" opacity="0.9" />

          {/* Cap visor with natural specular arc */}
          <path
            d="M14 19C17 21.8 31 21.8 34 19C31.5 18.2 16.5 18.2 14 19Z"
            fill="url(#pm-visor)"
          />
          <path
            d="M16.8 19.4C20 20.5 28 20.5 31.2 19.4"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="0.8"
            strokeLinecap="round"
          />

          {/* Metallic crest badge */}
          <path
            d="M24 9.6L27 11V13.6C27 15.2 25.7 16.4 24 17C22.3 16.4 21 15.2 21 13.6V11L24 9.6Z"
            fill="url(#pm-badge)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.7"
          />
        </svg>
      );

    case 'megaphone':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="mg-body" x1="11" y1="14" x2="34" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id="mg-accent" x1="28" y1="8" x2="40" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34EB9B" />
              <stop offset="100%" stopColor="#009E5A" />
            </linearGradient>
            <linearGradient id="mg-handle" x1="15" y1="27" x2="21" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>

          {/* Handle */}
          <path
            d="M15.5 26.5L18.2 38.2C18.5 39.5 19.7 40.3 21 40C22.3 39.7 23.1 38.5 22.8 37.2L20.5 26.5H15.5Z"
            fill="url(#mg-handle)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="0.8"
          />

          {/* Rear cap */}
          <rect x="8.5" y="18.5" width="5" height="9" rx="2.5" fill="#00B868" />

          {/* Main cone */}
          <path
            d="M12 18L34.5 10.2V35.8L12 28C11.2 27.7 10.8 27 10.8 26.1V19.9C10.8 19 11.2 18.3 12 18Z"
            fill="url(#mg-body)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.8"
          />

          {/* Subtle top specular band */}
          <path
            d="M13 19.2L32.5 12.6"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Rim & acoustic interior */}
          <ellipse cx="35.5" cy="23" rx="4.5" ry="13.2" fill="url(#mg-accent)" />
          <ellipse cx="35.8" cy="23" rx="2.7" ry="10.2" fill="#1E40AF" />
          <ellipse cx="35.4" cy="23" rx="1.3" ry="3.2" fill="#22C55E" />
        </svg>
      );

    case 'medical':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="med-depth" x1="10" y1="10" x2="39" y2="39" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="med-face" x1="10" y1="8" x2="35" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
            <linearGradient id="med-cross" x1="15" y1="13" x2="33" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="50%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
          </defs>

          {/* 3D extruded tile depth */}
          <rect x="9.5" y="10.5" width="30" height="30" rx="8.5" fill="url(#med-depth)" />
          {/* Front rounded tile */}
          <rect
            x="8.5"
            y="8.5"
            width="29.5"
            height="29.5"
            rx="8.5"
            fill="url(#med-face)"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="0.9"
          />

          {/* Tactile inset shadow for cross */}
          <path
            d="M20.5 14.5C20.5 13.7 21.2 13 22 13H24.5C25.3 13 26 13.7 26 14.5V20.5H32C32.8 20.5 33.5 21.2 33.5 22V24.5C33.5 25.3 32.8 26 32 26H26V32C26 32.8 25.3 33.5 24.5 33.5H22C21.2 33.5 20.5 32.8 20.5 32V26H14.5C13.7 26 13 25.3 13 24.5V22C13 21.2 13.7 20.5 14.5 20.5H20.5V14.5Z"
            fill="url(#med-cross)"
          />
          <path
            d="M21.8 14.3H24.6M14.3 21.8H19.5"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'fire':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fire-back" x1="15" y1="8" x2="36" y2="41" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="55%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#9A3412" />
            </linearGradient>
            <linearGradient id="fire-front" x1="13" y1="9" x2="33" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
            <linearGradient id="fire-core" x1="20" y1="22" x2="28" y2="39" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>

          {/* 3D extruded rear rim */}
          <path
            d="M26.5 7.5C28.8 13 36.2 18.8 36.2 27.6C36.2 35.1 30.6 40.8 24.4 40.8C17.8 40.8 12.8 35.3 12.8 28.4C12.8 22.8 15.8 19.2 18 16.5C18.3 19.5 20.1 21.3 21.8 21.5C20.9 16 23.2 11.2 26.5 7.5Z"
            fill="url(#fire-back)"
          />
          {/* Main front flame layer */}
          <path
            d="M25 8C27.2 13.4 34.4 19 34.4 27.6C34.4 34.7 29.2 40 23.4 40C17.2 40 12.4 34.8 12.4 28.2C12.4 22.9 15.2 19.5 17.3 17C17.6 19.8 19.3 21.5 20.9 21.7C20 16.3 22 11.6 25 8Z"
            fill="url(#fire-front)"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.8"
          />
          {/* Luminous inner core */}
          <path
            d="M24 22.5C26.2 25.5 29.2 28 29.2 32C29.2 35.7 26.6 38.4 23.6 38.4C20.5 38.4 18.2 35.9 18.2 32.5C18.2 29.5 20 27.4 21.5 26C21.8 27.7 22.7 28.5 23.6 28.5C23.1 25.9 23.4 24 24 22.5Z"
            fill="url(#fire-core)"
          />
        </svg>
      );

    case 'bulb':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="bulb-glass" cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="55%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </radialGradient>
            <linearGradient id="bulb-base" x1="18" y1="32" x2="30" y2="41" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="55%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>

          {/* Soft light rays */}
          <path
            d="M24 5.5V7.5M10.5 11.5L12 13M37.5 11.5L36 13M7.5 21H9.5M38.5 21H40.5"
            stroke="#FDE047"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Bulb dome */}
          <path
            d="M24 9.5C17.4 9.5 12.5 14.4 12.5 20.6C12.5 24.4 14.4 27.3 16.5 29.6C17.4 30.6 18 31.8 18.3 33.2H29.7C30 31.8 30.6 30.6 31.5 29.6C33.6 27.3 35.5 24.4 35.5 20.6C35.5 14.4 30.6 9.5 24 9.5Z"
            fill="url(#bulb-glass)"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.9"
          />
          {/* Specular reflection */}
          <path
            d="M16.5 16.5C17.5 13.8 19.8 12.3 22.5 12"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Internal filament */}
          <path
            d="M21 32.5V24.5L22.5 22.5L24 24.5L25.5 22.5L27 24.5V32.5"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Metallic screw base */}
          <rect x="18.3" y="33" width="11.4" height="6.2" rx="2.2" fill="url(#bulb-base)" />
          <path d="M18.8 35.2H29.2M19.2 37.3H28.8" stroke="#475569" strokeWidth="1" opacity="0.55" />
          <path d="M21.2 39.2H26.8C26.4 40.9 25.3 41.8 24 41.8C22.7 41.8 21.6 40.9 21.2 39.2Z" fill="#334155" />
        </svg>
      );

    case 'woman':
      return (
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 drop-shadow-[0_4px_8px_rgba(2,10,45,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="woman-badge" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="50%" stopColor="#C026D3" />
              <stop offset="100%" stopColor="#701A75" />
            </linearGradient>
            <linearGradient id="woman-core" x1="18" y1="12" x2="30" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#FCE7F3" />
            </linearGradient>
          </defs>

          <circle
            cx="24"
            cy="24"
            r="15.5"
            fill="url(#woman-badge)"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="0.9"
          />
          <circle
            cx="24"
            cy="19"
            r="5.5"
            fill="none"
            stroke="url(#woman-core)"
            strokeWidth="3"
          />
          <path
            d="M24 24.5V34.5M19.8 30H28.2"
            stroke="url(#woman-core)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
