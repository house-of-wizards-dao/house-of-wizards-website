// Layered ridges with a snow-capped summit, drawn behind the page heading.
export const Ridgeline = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 1440 420"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden
    className={className}
  >
    <defs>
      <radialGradient id="mm-sun" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ff8a4c" />
        <stop offset="55%" stopColor="#e2482b" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#e2482b" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="mm-peak" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3a4559" />
        <stop offset="100%" stopColor="#141b29" />
      </linearGradient>
    </defs>
    <circle cx="760" cy="215" r="165" fill="url(#mm-sun)" />
    <path
      d="M0 300 L140 220 L260 270 L420 170 L560 250 L700 190 L860 260 L1010 160 L1160 240 L1300 180 L1440 230 L1440 420 L0 420Z"
      fill="#1d2638"
    />
    <path
      d="M0 340 L180 280 L330 320 L520 230 L640 300 L760 60 L880 280 L1020 230 L1190 310 L1330 270 L1440 300 L1440 420 L0 420Z"
      fill="url(#mm-peak)"
    />
    <path
      d="M760 60 L716 145 L738 134 L752 152 L770 128 L790 146 L803 138Z"
      fill="#f2efe8"
    />
    <path
      d="M0 380 L220 330 L400 360 L600 320 L800 350 L1000 315 L1220 355 L1440 330 L1440 420 L0 420Z"
      fill="#0b1019"
    />
  </svg>
);
