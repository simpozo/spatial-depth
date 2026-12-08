interface SpatialSceneIconProps {
  className?: string;
  active?: boolean;
}

/**
 * Authentic hexagonal mountain + 4-point star icon representing
 * Samsung One UI 9.0 "Escena Espacial" in the preview bottom-right corner.
 */
export function SpatialSceneIcon({ className = 'w-6 h-6', active = false }: SpatialSceneIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Hexagon outer contour */}
      <path
        d="M16 2.5L27.5 9.14V22.42L16 29.06L4.5 22.42V9.14L16 2.5Z"
        stroke="currentColor"
        strokeWidth={active ? '2.2' : '1.9'}
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? '0.16' : '0'}
      />
      {/* Mountain foreground peaks */}
      <path
        d="M8.5 21.5L13.4 14.3L17.1 18.9L19.6 15.8L23.5 21.5H8.5Z"
        fill="currentColor"
        fillOpacity={active ? '1' : '0.92'}
      />
      {/* 4-point spatial star above right peak */}
      <path
        d="M20.4 7.8L21.15 10.15L23.5 10.9L21.15 11.65L20.4 14L19.65 11.65L17.3 10.9L19.65 10.15L20.4 7.8Z"
        fill="currentColor"
      />
    </svg>
  );
}
