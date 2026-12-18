import React from 'react';

/**
 * "Chintu" — Original friendly hardhat-wearing civic fixer robot mascot.
 * Strictly decorative (aria-hidden="true").
 *
 * @param {{ mood?: 'wave' | 'working' | 'happy' | 'confused' | 'sleeping', className?: string }} props
 */
export const Mascot = ({ mood = 'wave', className = 'w-24 h-24' }) => {
  const safeMood = ['wave', 'working', 'happy', 'confused', 'sleeping'].includes(mood)
    ? mood
    : 'wave';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Mood-specific top accents (sparkles / question mark / Zzz) */}
      {safeMood === 'happy' && (
        <g stroke="#0F1F3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 28 L23 20 L26 28 L34 31 L26 34 L23 42 L20 34 L12 31 Z" fill="#F59E0B" />
          <path d="M98 20 L100 14 L102 20 L108 22 L102 24 L100 30 L98 24 L92 22 Z" fill="#10B981" />
        </g>
      )}

      {safeMood === 'confused' && (
        <g>
          <circle cx="96" cy="24" r="10" fill="#FEF3C7" stroke="#0F1F3D" strokeWidth="3" />
          <path
            d="M93.5 21.5 C93.5 19.5 98.5 19.5 98.5 22 C98.5 24 96 24.5 96 26.5"
            fill="none"
            stroke="#0F1F3D"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="96" cy="29.5" r="1.4" fill="#0F1F3D" />
        </g>
      )}

      {safeMood === 'sleeping' && (
        <g
          fill="none"
          stroke="#0F1F3D"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M88 18 H97 L88 27 H97" />
          <path d="M101 11 H108 L101 18 H108" />
        </g>
      )}

      {/* Left Ear Comms Pod */}
      <rect
        x="24"
        y="43"
        width="9"
        height="16"
        rx="4"
        fill="#10B981"
        stroke="#0F1F3D"
        strokeWidth="3.5"
      />
      {/* Right Ear Comms Pod */}
      <rect
        x="87"
        y="43"
        width="9"
        height="16"
        rx="4"
        fill="#10B981"
        stroke="#0F1F3D"
        strokeWidth="3.5"
      />

      {/* Left Arm (mood-specific) */}
      {safeMood === 'happy' ? (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 79 C24 72 19 60 22 48" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M36 79 C24 72 19 60 22 48" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="22" cy="46" r="5.5" fill="#F59E0B" />
        </g>
      ) : (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 80 C25 83 22 92 25 99" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M36 80 C25 83 22 92 25 99" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="25" cy="100" r="5" fill="#F59E0B" />
        </g>
      )}

      {/* Right Arm (mood-specific) */}
      {safeMood === 'wave' && (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 78 C96 70 101 57 98 44" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M84 78 C96 70 101 57 98 44" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="98" cy="42" r="5.5" fill="#F59E0B" />
          {/* Wave motion lines */}
          <path d="M107 37 C110 40 110 44 107 47" fill="none" stroke="#F59E0B" strokeWidth="2.8" />
        </g>
      )}

      {safeMood === 'happy' && (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 79 C96 72 101 60 98 48" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M84 79 C96 72 101 60 98 48" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="98" cy="46" r="5.5" fill="#F59E0B" />
        </g>
      )}

      {safeMood === 'working' && (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 81 C95 82 101 74 99 64" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M84 81 C95 82 101 74 99 64" fill="none" strokeWidth="4" stroke="#10B981" />
          {/* Wrench held in claw */}
          <path d="M98 63 L109 45" stroke="#0F1F3D" strokeWidth="6.5" />
          <path d="M98 63 L109 45" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="110" cy="43" r="6" fill="#F59E0B" />
          <circle cx="111.5" cy="41.5" r="2.2" fill="#0F1F3D" />
          <circle cx="98" cy="64" r="5.2" fill="#F59E0B" />
        </g>
      )}

      {safeMood === 'confused' && (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 80 C98 72 100 50 86 35" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M84 80 C98 72 100 50 86 35" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="85" cy="34" r="5" fill="#F59E0B" />
        </g>
      )}

      {safeMood === 'sleeping' && (
        <g stroke="#0F1F3D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 80 C95 83 98 92 95 99" fill="none" strokeWidth="8" stroke="#0F1F3D" />
          <path d="M84 80 C95 83 98 92 95 99" fill="none" strokeWidth="4" stroke="#10B981" />
          <circle cx="95" cy="100" r="5" fill="#F59E0B" />
        </g>
      )}

      {/* Boots / Road-Fixer Treads */}
      <rect
        x="40"
        y="102"
        width="16"
        height="11"
        rx="5"
        fill="#0F1F3D"
        stroke="#0F1F3D"
        strokeWidth="3"
      />
      <rect x="43" y="109" width="10" height="3" rx="1.5" fill="#F59E0B" />
      <rect
        x="64"
        y="102"
        width="16"
        height="11"
        rx="5"
        fill="#0F1F3D"
        stroke="#0F1F3D"
        strokeWidth="3"
      />
      <rect x="67" y="109" width="10" height="3" rx="1.5" fill="#F59E0B" />

      {/* Torso */}
      <rect
        x="36"
        y="74"
        width="48"
        height="31"
        rx="12"
        fill="#10B981"
        stroke="#0F1F3D"
        strokeWidth="3.5"
      />

      {/* Torso Chest Screen */}
      <rect
        x="45"
        y="80"
        width="30"
        height="18"
        rx="5"
        fill="#0F1F3D"
      />

      {/* Chest Screen Badge per Mood */}
      {safeMood === 'happy' ? (
        <path
          d="M53 89 L58 94 L68 84"
          fill="none"
          stroke="#10B981"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : safeMood === 'working' ? (
        <g>
          <circle cx="60" cy="89" r="5" fill="none" stroke="#F59E0B" strokeWidth="2.8" />
          <circle cx="60" cy="89" r="1.8" fill="#10B981" />
        </g>
      ) : safeMood === 'sleeping' ? (
        <rect x="52" y="88" width="16" height="2.8" rx="1.4" fill="#F59E0B" opacity="0.7" />
      ) : (
        <g>
          <rect x="51" y="86" width="5" height="6" rx="1" fill="#F59E0B" />
          <rect x="58" y="84" width="4" height="8" rx="1" fill="#FFFFFF" />
          <rect x="64" y="85" width="5" height="7" rx="1" fill="#10B981" />
        </g>
      )}

      {/* Robot Head */}
      <rect
        x="31"
        y="30"
        width="58"
        height="42"
        rx="15"
        fill="#FFFFFF"
        stroke="#0F1F3D"
        strokeWidth="3.5"
      />

      {/* Safety Hardhat (tilted slightly on sleeping/confused) */}
      <g transform={safeMood === 'sleeping' ? 'rotate(-5 60 28)' : safeMood === 'confused' ? 'rotate(-4 60 28)' : undefined}>
        {/* Top Safety Beacon */}
        <rect
          x="56"
          y="7"
          width="8"
          height="7"
          rx="3"
          fill="#10B981"
          stroke="#0F1F3D"
          strokeWidth="3"
        />
        {/* Hardhat Dome */}
        <path
          d="M31 32 C31 17 44 12 60 12 C76 12 89 17 89 32 Z"
          fill="#F59E0B"
          stroke="#0F1F3D"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Center Ridge */}
        <rect x="56" y="13" width="8" height="14" rx="3" fill="#FBBF24" stroke="#0F1F3D" strokeWidth="2.5" />
        {/* Hardhat Brim */}
        <rect
          x="26"
          y="29"
          width="68"
          height="7"
          rx="3.5"
          fill="#F59E0B"
          stroke="#0F1F3D"
          strokeWidth="3.5"
        />
      </g>

      {/* Eyes ("Gol Aankhein" — Big Round Eyes) & Mouth per Mood */}
      {safeMood === 'sleeping' ? (
        <g>
          {/* Round eye rings + gentle closed arcs */}
          <circle cx="47" cy="50" r="8" fill="#EEF2F8" stroke="#0F1F3D" strokeWidth="3" />
          <path d="M41.5 50 Q47 55 52.5 50" fill="none" stroke="#0F1F3D" strokeWidth="3" strokeLinecap="round" />

          <circle cx="73" cy="50" r="8" fill="#EEF2F8" stroke="#0F1F3D" strokeWidth="3" />
          <path d="M67.5 50 Q73 55 78.5 50" fill="none" stroke="#0F1F3D" strokeWidth="3" strokeLinecap="round" />

          {/* Small peaceful mouth */}
          <circle cx="60" cy="62" r="2.3" fill="#0F1F3D" />
        </g>
      ) : (
        <g>
          {/* Left Round Eye */}
          <circle
            cx="47"
            cy="50"
            r={safeMood === 'confused' ? '7' : '8'}
            fill="#0F1F3D"
          />
          <circle cx="44.5" cy="47.5" r="2.8" fill="#FFFFFF" />
          <circle cx="49.5" cy="52.5" r="1.2" fill="#10B981" />

          {/* Right Round Eye */}
          <circle
            cx="73"
            cy="50"
            r={safeMood === 'confused' ? '9' : '8'}
            fill="#0F1F3D"
          />
          <circle cx="70.5" cy="47.5" r="3" fill="#FFFFFF" />
          <circle cx="75.5" cy="52.5" r="1.2" fill="#10B981" />

          {/* Working determined eyebrows */}
          {safeMood === 'working' && (
            <g stroke="#0F1F3D" strokeWidth="3" strokeLinecap="round">
              <path d="M40 40 L53 42" />
              <path d="M80 40 L67 42" />
            </g>
          )}

          {/* Happy cheeks */}
          {safeMood === 'happy' && (
            <g fill="#F59E0B" opacity="0.85">
              <circle cx="38" cy="59" r="3.2" />
              <circle cx="82" cy="59" r="3.2" />
            </g>
          )}

          {/* Mouth */}
          {safeMood === 'confused' ? (
            <path
              d="M52 62 Q56 59 60 62 Q64 65 68 62"
              fill="none"
              stroke="#0F1F3D"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ) : safeMood === 'happy' ? (
            <path
              d="M50 59 Q60 69 70 59 Z"
              fill="#10B981"
              stroke="#0F1F3D"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          ) : safeMood === 'working' ? (
            <path
              d="M53 62 H67"
              fill="none"
              stroke="#0F1F3D"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M52 60 Q60 67 68 60"
              fill="none"
              stroke="#0F1F3D"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
        </g>
      )}
    </svg>
  );
};
