interface CricketBatIconProps {
  className?: string;
}

/**
 * Custom futuristic 3D-inspired cricket bat emblem (handle, grip ridges,
 * tapered shoulders, wide blade, and central spine bevel) for JARVIS AI.
 * Inherits currentColor so it blends seamlessly with the existing neon orb styling.
 */
export function CricketBatIcon({ className }: CricketBatIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(1.4 -1.1) rotate(40 12 12)">
        {/* Handle cap & grip shaft */}
        <rect x="10.55" y="1.3" width="2.9" height="1.35" rx="0.65" fill="currentColor" />
        <rect
          x="10.85"
          y="2.2"
          width="2.3"
          height="6.1"
          rx="0.5"
          fill="currentColor"
          fillOpacity="0.92"
        />
        {/* Sculpted rubber grip ridges */}
        <line x1="10.85" y1="3.85" x2="13.15" y2="3.85" stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.55" />
        <line x1="10.85" y1="5.25" x2="13.15" y2="5.25" stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.55" />
        <line x1="10.85" y1="6.65" x2="13.15" y2="6.65" stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.55" />

        {/* Tapered shoulders & broad cricket bat blade */}
        <path
          d="M10.85 8.15C8.55 8.75 7.9 9.75 7.9 11.1V20.5C7.9 21.85 9.1 22.55 12 22.55C14.9 22.55 16.1 21.85 16.1 20.5V11.1C16.1 9.75 15.45 8.75 13.15 8.15Z"
          fill="currentColor"
        />

        {/* Subtle 3D right-bevel depth facet */}
        <path
          d="M12 8.15H13.15C15.45 8.75 16.1 9.75 16.1 11.1V20.5C16.1 21.85 14.9 22.55 12 22.55V8.15Z"
          fill="#0B1F4D"
          fillOpacity="0.22"
        />

        {/* Shoulder collar notch separating handle and blade */}
        <line
          x1="10.6"
          y1="8.2"
          x2="13.4"
          y2="8.2"
          stroke="#0B1F4D"
          strokeOpacity="0.28"
          strokeWidth="0.65"
          strokeLinecap="round"
        />

        {/* Central raised willow spine ridge highlight */}
        <path
          d="M12 8.65V21.7"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="0.7"
          strokeLinecap="round"
        />

        {/* Subtle left-edge bevel highlight */}
        <path
          d="M8.75 10.9V20.1"
          stroke="#FFFFFF"
          strokeOpacity="0.34"
          strokeWidth="0.55"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
