"use client";

/** 全站唯一 iOS 风格开关（开 = LOGO 金色）。设置类开关一律用它，不另写。 */
export function IosSettingsSwitch({
  checked,
  onChange,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  "aria-label": string;
  "aria-describedby"?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      onClick={() => onChange(!checked)}
      className={[
        "relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full border-0 p-0 transition-colors motion-reduce:transition-none",
        // 开关 on 态 = accent（LOGO 黄），不是成功绿 —— 「这项设置开着」和
        // 「读完 / 已获得」是两套语义。和成就墙那三个开关保持一致。
        checked ? "bg-[var(--ab-c-gold)]" : "bg-ink/20 dark:bg-white/20",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={[
          "pointer-events-none absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(var(--ab-c-black-rgb)/0.12),0_1px_1px_rgb(var(--ab-c-black-rgb)/0.14)] transition-transform motion-reduce:transition-none",
          checked ? "translate-x-[22px]" : "translate-x-0",
        ].join(" ")}
      />
    </button>
  );
}
