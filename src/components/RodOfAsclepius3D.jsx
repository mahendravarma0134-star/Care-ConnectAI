export function RodOfAsclepius3D({ className = 'size-16 sm:size-20 xl:size-24' }) {
  return (
    <span
      aria-label="3D Rod of Asclepius medical emblem"
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
    >
      {/* Ambient cyan glow behind emblem */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full bg-cyan-400/35 blur-xl"
      />
      <svg
        viewBox="0 0 128 128"
        className="relative size-full overflow-visible"
        fill="none"
        aria-hidden="true"
        style={{
          filter:
            'drop-shadow(2px 4px 0 rgba(9, 36, 93, 0.72)) drop-shadow(0 12px 22px rgba(6, 182, 212, 0.48))',
        }}
      >
        <defs>
          {/* Metallic staff gradient */}
          <linearGradient id="asclepius-staff" x1="56" y1="12" x2="72" y2="116" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ecfeff" />
            <stop offset="20%" stopColor="#38bdf8" />
            <stop offset="52%" stopColor="#1d4ed8" />
            <stop offset="82%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#67e8f9" />
          </linearGradient>

          {/* Horizontal sheen across staff */}
          <linearGradient id="asclepius-staff-sheen" x1="58" y1="64" x2="70" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0c2d6e" />
            <stop offset="32%" stopColor="#67e8f9" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="75%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#0f2d73" />
          </linearGradient>

          {/* Serpent body dark back coils */}
          <linearGradient id="serpent-back" x1="30" y1="26" x2="98" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0d3580" />
            <stop offset="50%" stopColor="#0a2561" />
            <stop offset="100%" stopColor="#0e4a92" />
          </linearGradient>

          {/* Serpent body glossy front coils */}
          <linearGradient id="serpent-front" x1="26" y1="22" x2="102" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#cffafe" />
            <stop offset="24%" stopColor="#22d3ee" />
            <stop offset="52%" stopColor="#0284c7" />
            <stop offset="78%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#67e8f9" />
          </linearGradient>

          {/* Top orb radial highlight */}
          <radialGradient id="staff-orb" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="35%" stopColor="#67e8f9" />
            <stop offset="75%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </radialGradient>

          {/* Subtle halo ring */}
          <linearGradient id="halo-ring" x1="16" y1="16" x2="112" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#0ea5e9" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Subtle 3D glossy medical ring */}
        <circle
          cx="64"
          cy="64"
          r="52"
          fill="url(#serpent-back)"
          fillOpacity="0.16"
          stroke="url(#halo-ring)"
          strokeWidth="2.5"
        />
        <circle
          cx="64"
          cy="64"
          r="46"
          stroke="#e0f7ff"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Back coils of the serpent (passing behind staff) */}
        <path
          d="M52 29 C35 30, 32 45, 55 48"
          stroke="url(#serpent-back)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M74 52 C92 55, 91 71, 69 74"
          stroke="url(#serpent-back)"
          strokeWidth="9.5"
          strokeLinecap="round"
        />
        <path
          d="M56 78 C39 81, 41 95, 61 97"
          stroke="url(#serpent-back)"
          strokeWidth="8.5"
          strokeLinecap="round"
        />

        {/* Central Staff (Rod) with 3D metallic shading */}
        <path
          d="M59 24 L69 24 L67 109 C66.8 113, 61.2 113, 61 109 Z"
          fill="url(#asclepius-staff-sheen)"
          stroke="#a5f3fc"
          strokeWidth="1"
        />
        {/* Staff top collar & finial orb */}
        <rect
          x="54"
          y="21"
          width="20"
          height="5.5"
          rx="2.75"
          fill="url(#asclepius-staff)"
          stroke="#cffafe"
          strokeWidth="1"
        />
        <circle
          cx="64"
          cy="14.5"
          r="7.5"
          fill="url(#staff-orb)"
          stroke="#cffafe"
          strokeWidth="1.2"
        />

        {/* Front coils of the serpent (passing in front of staff) */}
        <path
          d="M46 31 C56 26, 82 28, 86 40 C89 50, 44 50, 41 62 C38 73, 86 73, 83 84 C80 93, 55 95, 62 103"
          stroke="#082052"
          strokeWidth="11.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />
        <path
          d="M46 30 C56 25, 82 27, 86 39 C89 49, 44 49, 41 61 C38 72, 86 72, 83 83 C80 92, 55 94, 62 102"
          stroke="url(#serpent-front)"
          strokeWidth="9.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bright cyan-white specular ridge along front serpent coils */}
        <path
          d="M47 28.5 C57 24, 80 26, 84 37.5 M43 60 C41 68, 80 70, 81 80"
          stroke="#ecfeff"
          strokeOpacity="0.85"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Sculpted Serpent Head facing left-upward */}
        <path
          d="M48 31 C42 29, 34 31, 30 27 C34 22, 43 21, 50 25 Z"
          fill="url(#serpent-front)"
          stroke="#cffafe"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="38.5" cy="25.5" r="1.4" fill="#ffffff" />
      </svg>
    </span>
  );
}
