/** 字号「A− / A＋」单色图标（金句页、首页经文设置共用，准则 A+）。 */
export function IconTextScale({ larger, className }: { larger?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M7.5 15.5 12 6l4.5 9.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.4 12h5.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <path d={larger ? "M12 17v4M10 19h4" : "M8 18.25h8"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
