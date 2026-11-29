/** Decorative backdrop for the village: ice floes and a calm sea along the bottom of the stage. */
export function VillageScenery() {
  return (
    <svg
      className="village__scenery"
      viewBox="0 0 800 240"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 150 L70 96 L120 118 L190 60 L260 128 L300 112 L340 150 Z" fill="#cfe9f5" opacity="0.18" />
      <path d="M470 150 L540 84 L585 104 L640 46 L720 120 L800 98 L800 150 Z" fill="#cfe9f5" opacity="0.14" />
      <path d="M0 150 H800 V240 H0 Z" fill="#0d2f52" />
      <path
        d="M0 160 Q50 150 100 160 T200 160 T300 160 T400 160 T500 160 T600 160 T700 160 T800 160"
        fill="none"
        stroke="#5fd4e6"
        strokeOpacity="0.35"
        strokeWidth="3"
      />
      <path
        d="M0 190 Q50 182 100 190 T200 190 T300 190 T400 190 T500 190 T600 190 T700 190 T800 190"
        fill="none"
        stroke="#5fd4e6"
        strokeOpacity="0.2"
        strokeWidth="3"
      />
      <path d="M560 150 L600 132 L660 134 L690 150 Z" fill="#e8f6fc" opacity="0.5" />
    </svg>
  )
}
