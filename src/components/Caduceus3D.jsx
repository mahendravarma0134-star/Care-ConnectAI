export function Caduceus3D({ className = 'size-14 sm:size-20 xl:size-24' }) {
  return (
    <span
      role="img"
      aria-label="3D Caduceus medical emblem"
      className={`caduceus-float relative inline-flex shrink-0 items-center justify-center ${className}`}
    >
      {/* Soft cyan & electric-blue radial glow behind the Caduceus */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-cyan-400/35 blur-xl"
      />
      <svg
        viewBox="0 0 140 140"
        className="relative size-full overflow-visible"
        fill="none"
        aria-hidden="true"
        style={{
          filter:
            'drop-shadow(0 8px 18px rgba(13, 53, 128, 0.45)) drop-shadow(0 0 16px rgba(34, 211, 238, 0.48))',
        }}
      >
        <defs>
          {/* Polished metallic royal-blue staff shading */}
          <linearGradient id="cad-staff" x1="64" y1="70" x2="76" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0b2868" />
            <stop offset="28%" stopColor="#2563eb" />
            <stop offset="48%" stopColor="#bae6fd" />
            <stop offset="62%" stopColor="#38bdf8" />
            <stop offset="85%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#091f52" />
          </linearGradient>

          {/* Polished top sphere radial gradient */}
          <radialGradient id="cad-orb" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="24%" stopColor="#7dd3fc" />
            <stop offset="56%" stopColor="#2563eb" />
            <stop offset="86%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#0a1f52" />
          </radialGradient>

          {/* Wing gradients (symmetrical left & right) */}
          <linearGradient id="cad-wing-l" x1="12" y1="24" x2="68" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="26%" stopColor="#38bdf8" />
            <stop offset="56%" stopColor="#1d4ed8" />
            <stop offset="88%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#0f2966" />
          </linearGradient>
          <linearGradient id="cad-wing-r" x1="128" y1="24" x2="72" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="26%" stopColor="#38bdf8" />
            <stop offset="56%" stopColor="#1d4ed8" />
            <stop offset="88%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#0f2966" />
          </linearGradient>

          {/* Snake back vs front 3D shading */}
          <linearGradient id="cad-snake-back" x1="42" y1="36" x2="98" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0c2d6e" />
            <stop offset="50%" stopColor="#081e4f" />
            <stop offset="100%" stopColor="#0d3b88" />
          </linearGradient>
          <linearGradient id="cad-snake-front" x1="42" y1="32" x2="98" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="22%" stopColor="#38bdf8" />
            <stop offset="52%" stopColor="#1d4ed8" />
            <stop offset="80%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>

          {/* Glowing cyan & electric-blue orbital ring */}
          <linearGradient id="cad-ring-base" x1="12" y1="52" x2="128" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="35%" stopColor="#2563eb" />
            <stop offset="68%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id="cad-ring-pulse" x1="10" y1="72" x2="130" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.1" />
            <stop offset="45%" stopColor="#e0f7ff" stopOpacity="0.98" />
            <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* LAYER 1: Back half of diagonal orbital ring (passes cleanly BEHIND the Caduceus) */}
        <g transform="rotate(-26 70 72)" opacity="0.88">
          <path
            d="M 10 72 A 60 20 0 0 1 130 72"
            stroke="#0ea5e9"
            strokeOpacity="0.28"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M 10 72 A 60 20 0 0 1 130 72"
            stroke="url(#cad-ring-base)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M 10 72 A 60 20 0 0 1 130 72"
            className="caduceus-orbit-back"
            stroke="url(#cad-ring-pulse)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* LAYER 2: Back coils of BOTH snakes passing behind central staff */}
        <path
          d="M 96 42 C 97 49, 82 52, 70 53 C 58 54, 46 57, 46 63"
          stroke="url(#cad-snake-back)"
          strokeWidth="6.4"
          strokeLinecap="round"
        />
        <path
          d="M 88 57 C 90 65, 79 67, 70 69 C 60 71, 49 74, 51 80"
          stroke="url(#cad-snake-back)"
          strokeWidth="5.8"
          strokeLinecap="round"
        />
        <path
          d="M 54 79 C 56 86, 63 88, 70 90 C 78 92, 85 95, 81 101"
          stroke="url(#cad-snake-back)"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M 81 100 C 77 104, 71 107, 65 112"
          stroke="url(#cad-snake-back)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* LAYER 3: Symmetrical sculpted wings (left & right) behind/anchored at top collar */}
        {/* Left Wing */}
        <g>
          {/* Under-bevel shadow */}
          <path
            d="M 65 32 C 51 24, 30 22, 11 26 C 18 33, 27 36, 38 37 C 24 39, 17 42, 19 45 C 29 45, 39 45, 48 44 C 34 48, 28 50, 29 53 C 42 52, 55 49, 65 40 Z"
            fill="#0a2561"
            opacity="0.72"
            transform="translate(1 2.2)"
          />
          <path
            d="M 65 31 C 51 23, 30 21, 11 25 C 18 32, 27 35, 38 36 C 24 38, 17 41, 19 44 C 29 44, 39 44, 48 43 C 34 47, 28 49, 29 52 C 42 51, 55 48, 65 39 Z"
            fill="url(#cad-wing-l)"
            stroke="#7dd3fc"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M 15 26 C 32 23, 50 25, 62 32 M 23 36 C 35 35, 48 35, 58 36 M 24 44 C 36 44, 48 43, 59 39"
            stroke="#e0f2fe"
            strokeOpacity="0.65"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* Right Wing (exact horizontal mirror around x=70) */}
        <g>
          <path
            d="M 75 32 C 89 24, 110 22, 129 26 C 122 33, 113 36, 102 37 C 116 39, 123 42, 121 45 C 111 45, 101 45, 92 44 C 106 48, 112 50, 111 53 C 98 52, 85 49, 75 40 Z"
            fill="#0a2561"
            opacity="0.72"
            transform="translate(-1 2.2)"
          />
          <path
            d="M 75 31 C 89 23, 110 21, 129 25 C 122 32, 113 35, 102 36 C 116 38, 123 41, 121 44 C 111 44, 101 44, 92 43 C 106 47, 112 49, 111 52 C 98 51, 85 48, 75 39 Z"
            fill="url(#cad-wing-r)"
            stroke="#7dd3fc"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M 125 26 C 108 23, 90 25, 78 32 M 117 36 C 105 35, 92 35, 82 36 M 116 44 C 104 44, 92 43, 81 39"
            stroke="#e0f2fe"
            strokeOpacity="0.65"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* LAYER 4: Central Vertical Royal-Blue Staff, Collar, & Polished Top Sphere */}
        <path
          d="M 65.5 29 L 74.5 29 L 72.4 123 C 72.1 126.5, 67.9 126.5, 67.6 123 Z"
          fill="url(#cad-staff)"
          stroke="#7dd3fc"
          strokeWidth="0.9"
        />
        {/* Wing Collar Band */}
        <rect
          x="61"
          y="25.5"
          width="18"
          height="5"
          rx="2.5"
          fill="url(#cad-staff)"
          stroke="#bae6fd"
          strokeWidth="0.9"
        />
        {/* Polished Blue Finial Sphere */}
        <circle
          cx="70"
          cy="18"
          r="7.4"
          fill="url(#cad-orb)"
          stroke="#bae6fd"
          strokeWidth="1.1"
        />

        {/* LAYER 5: Front crossing coils of BOTH snakes passing cleanly IN FRONT of staff */}
        {/* Contact drop shadows for realistic depth separation */}
        <path
          d="M 46 42 C 47 50, 86 52, 92 61 M 49 63 C 51 71, 86 73, 87 82 M 53 81 C 55 89, 82 91, 81 98"
          stroke="#071a47"
          strokeOpacity="0.45"
          strokeWidth="8.2"
          strokeLinecap="round"
          transform="translate(0 1.6)"
        />

        {/* Snake A (Left-headed front crossovers) */}
        <path
          d="M 45 41 C 46 49, 88 51, 91 59 M 49 62 C 52 70, 88 72, 86 81 M 53 82 C 56 89, 83 91, 81 99 M 59 101 C 64 105, 71 108, 75 113"
          stroke="url(#cad-snake-front)"
          strokeWidth="6.4"
          strokeLinecap="round"
        />
        {/* Snake B (Right-headed front crossovers) */}
        <path
          d="M 95 41 C 94 49, 52 51, 49 59 M 91 62 C 88 70, 52 72, 54 81 M 87 82 C 84 89, 57 91, 59 99"
          stroke="url(#cad-snake-front)"
          strokeWidth="6.2"
          strokeLinecap="round"
        />

        {/* Glossy cyan-white specular highlights along front serpent coils */}
        <path
          d="M 52 46 C 64 49, 80 51, 87 56 M 88 46 C 76 49, 60 51, 53 56 M 55 66 C 66 69, 78 72, 83 77 M 85 66 C 74 69, 62 72, 57 77"
          stroke="#e0f2fe"
          strokeOpacity="0.72"
          strokeWidth="1.35"
          strokeLinecap="round"
        />

        {/* Symmetrical Snake Necks & Sculpted Heads facing each other below wings */}
        <path
          d="M 45 41 C 43 35, 48 31, 55 33"
          stroke="url(#cad-snake-front)"
          strokeWidth="5.4"
          strokeLinecap="round"
        />
        <path
          d="M 54 31 C 59 31, 63 34, 60 36 C 57 38, 52 37, 50 34 Z"
          fill="url(#cad-snake-front)"
          stroke="#bae6fd"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <circle cx="57" cy="33.6" r="1.05" fill="#ffffff" />

        <path
          d="M 95 41 C 97 35, 92 31, 85 33"
          stroke="url(#cad-snake-front)"
          strokeWidth="5.4"
          strokeLinecap="round"
        />
        <path
          d="M 86 31 C 81 31, 77 34, 80 36 C 83 38, 88 37, 90 34 Z"
          fill="url(#cad-snake-front)"
          stroke="#bae6fd"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <circle cx="83" cy="33.6" r="1.05" fill="#ffffff" />

        {/* LAYER 6: Front half of diagonal glowing orbital ring (passes IN FRONT of lower staff & snakes) */}
        <g transform="rotate(-26 70 72)">
          {/* Soft bloom glow */}
          <path
            d="M 130 72 A 60 20 0 0 1 10 72"
            stroke="#22d3ee"
            strokeOpacity="0.34"
            strokeWidth="9"
            strokeLinecap="round"
          />
          {/* Deep electric-blue bevel body */}
          <path
            d="M 130 72 A 60 20 0 0 1 10 72"
            stroke="url(#cad-ring-base)"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Animated rotating bright cyan energy sweep */}
          <path
            d="M 130 72 A 60 20 0 0 1 10 72"
            className="caduceus-orbit-front"
            stroke="url(#cad-ring-pulse)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </span>
  );
}
