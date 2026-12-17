/** Brand mark: a solid ink tile with a cobalt pointer. */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-[7px] bg-[#0B0D12]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none">
        <path d="M5 3.5l13 7.2-5.6 1.5 3.3 6.1-2.4 1.3-3.3-6.1L5.6 17z" fill="#ffffff" />
        <circle cx="19" cy="5" r="2.2" fill="#1D4ED8" />
      </svg>
    </span>
  );
}
