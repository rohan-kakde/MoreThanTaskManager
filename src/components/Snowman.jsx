import React from 'react';

export default function Snowman({ size = 84 }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 100 115" fill="none">
      {/* Ground shadow */}
      <ellipse cx="50" cy="108" rx="30" ry="5" fill="#fde047" opacity="0.5" />
      {/* Bottom snowball */}
      <circle cx="50" cy="82" r="24" fill="#FFFFFF" stroke="#eab308" strokeWidth="2.5" />
      {/* Buttons */}
      <circle cx="50" cy="76" r="2.5" fill="#1f2937" />
      <circle cx="50" cy="86" r="2.5" fill="#1f2937" />
      {/* Scarf */}
      <path d="M35 59 Q50 66 65 59" stroke="#facc15" strokeWidth="7" strokeLinecap="round" />
      <path d="M58 62 L63 77" stroke="#eab308" strokeWidth="6" strokeLinecap="round" />
      {/* Head */}
      <circle cx="50" cy="43" r="18" fill="#FFFFFF" stroke="#eab308" strokeWidth="2.5" />
      {/* Eyes */}
      <circle cx="44" cy="39" r="2.2" fill="#1f2937" />
      <circle cx="56" cy="39" r="2.2" fill="#1f2937" />
      {/* Carrot nose */}
      <path d="M50 43 L63 45 L50 48 Z" fill="#f97316" />
      {/* Smile */}
      <path d="M43 51 Q50 56 57 51" stroke="#1f2937" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* Winter Hat */}
      <rect x="33" y="24" width="34" height="5" rx="2.5" fill="#eab308" />
      <path d="M37 24 L50 6 L63 24 Z" fill="#facc15" stroke="#eab308" strokeWidth="1.5" />
      <circle cx="50" cy="6" r="4" fill="#FFFFFF" stroke="#eab308" strokeWidth="1.5" />
    </svg>
  );
}
