/** Cushion logo: a soft pillow (the savings cushion) with a stitched seam and a small health cross. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M6 12 C 6 6, 10 5, 20 6 C 30 5, 34 6, 34 12 C 35 18, 35 22, 34 28 C 34 34, 30 35, 20 34 C 10 35, 6 34, 6 28 C 5 22, 5 18, 6 12 Z" fill="#1f5c99" />
      <path d="M10 13 C 10 10, 13 9.5, 20 10 C 27 9.5, 30 10, 30 13 C 30.6 18, 30.6 22, 30 27 C 30 30, 27 30.5, 20 30 C 13 30.5, 10 30, 10 27 C 9.4 22, 9.4 18, 10 13 Z" fill="none" stroke="#9cc3ea" strokeWidth="1.2" strokeDasharray="2 2" />
      <rect x="18" y="14" width="4" height="12" rx="1.2" fill="#ffd166" />
      <rect x="14" y="18" width="12" height="4" rx="1.2" fill="#ffd166" />
    </svg>
  );
}
