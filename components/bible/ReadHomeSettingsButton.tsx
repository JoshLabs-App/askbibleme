"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { ShellUserSheetContent } from "@/components/shell/ShellUserSheetContent";

/**
 * 圣经页右上角设置（JOSHUA 2026-12-10「这3部分……放在圣经页的右上角，一个设置标」）：
 * 点开一张小卡片：字号 · 译本 · 语言（与设置弹层同一个组件的 prefs 段）。点别处自动关。
 */
export function ReadHomeSettingsButton() {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="read-home-settings">
      <button
        type="button"
        className="read-home-settings__btn"
        aria-label={locale === "en" ? "Settings" : "设置"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <ShellMaterialIcon name="tune" size={20} color="currentColor" />
      </button>
      {open ? (
        <div className="read-home-settings__pop" role="dialog">
          <ShellUserSheetContent onClose={() => setOpen(false)} part="prefs" />
        </div>
      ) : null}
    </div>
  );
}
