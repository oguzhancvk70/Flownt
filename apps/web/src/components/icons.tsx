// Minimal inline stroke icons (24x24, currentColor) — no icon-library dependency.
// Kept deliberately simple/geometric to match the app's editorial look.

type IconProps = { size?: number };

function base(size = 20) {
  return { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
}

export function TrendUpIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <polyline points="3,17 10,10 14,14 21,6" />
      <polyline points="15,6 21,6 21,12" />
    </svg>
  );
}

export function TrendDownIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <polyline points="3,7 10,14 14,10 21,18" />
      <polyline points="21,12 21,18 15,18" />
    </svg>
  );
}

export function LayersIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <polygon points="12,3 21,8 12,13 3,8" />
      <polyline points="3,13 12,18 21,13" />
      <polyline points="3,17.5 12,22.5 21,17.5" />
    </svg>
  );
}

export function ScaleIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <line x1="12" y1="3" x2="12" y2="21" />
      <line x1="5" y1="7" x2="19" y2="7" />
      <path d="M5 7 L2 13 a3.2 3.2 0 0 0 6 0 Z" />
      <path d="M19 7 L16 13 a3.2 3.2 0 0 0 6 0 Z" />
      <line x1="8.5" y1="21" x2="15.5" y2="21" />
    </svg>
  );
}

export function PieIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <path d="M12 3 v9 l7.79 4.5" />
      <path d="M12 3 A9 9 0 1 1 4.2 16.5" />
    </svg>
  );
}

export function MenuIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <line x1="3.5" y1="6.5" x2="20.5" y2="6.5" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
      <line x1="3.5" y1="17.5" x2="20.5" y2="17.5" />
    </svg>
  );
}

export function UserIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20c1.4-4 5-6 7.5-6s6.1 2 7.5 6" />
    </svg>
  );
}

export function EditIcon({ size }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden>
      <path d="M4 20 l0.9 -4.2 L16 4.7 a1.8 1.8 0 0 1 2.6 0 l0.7 0.7 a1.8 1.8 0 0 1 0 2.6 L8.2 19.1 Z" />
      <line x1="14.2" y1="6.5" x2="17.5" y2="9.8" />
    </svg>
  );
}
