"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";

/**
 * 二级页唯一返回键（D-270）：与一级页左上菜单同位置、同尺寸（44px 热区），
 * 各页面不再自己画返回按钮。
 */
export function ShellSecondaryBackButton({ href }: { href: string }) {
  const router = useRouter();
  const { locale } = useLocale();
  return (
    <div className="pointer-events-none fixed left-0 top-0 z-[50] pl-[max(0.35rem,env(safe-area-inset-left,0px))] pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+0.375rem)]">
      <button
        type="button"
        onClick={() => router.push(href)}
        aria-label={locale === "en" ? "Back" : locale === "zh-TW" ? "返回" : "返回"}
        className="chrome-float-hit pointer-events-auto flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink/85 transition hover:bg-ink/[0.06] active:scale-[0.97]"
      >
        <ShellMaterialIcon name="arrow_back_ios_new" size={18} color="currentColor" />
      </button>
    </div>
  );
}
