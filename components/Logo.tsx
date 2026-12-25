/** Cushion mark: a ledger page with a highlighted line, the amount that covered 9 in 10 people. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="4" y="3" width="24" height="26" rx="2" fill="#fff" stroke="#18241f" strokeWidth="2" />
      <rect x="7" y="17" width="18" height="5" fill="#f7d867" />
      <path d="M8 9h16M8 13.5h16M8 19.5h16M8 25h10" stroke="#18241f" strokeWidth="1.5" />
      <path d="M8 19.5h16" stroke="#1d5b45" strokeWidth="2.5" />
    </svg>
  );
}
