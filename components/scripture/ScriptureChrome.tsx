import type { ReactNode } from "react";
import { ShellTemplateChromeLayout } from "@/components/shell/ShellTemplateChromeLayout";
import { PRAYER_SHELL_FILL_LIGHT } from "@/lib/prayer/prayer-shell-fill";

type Props = {
  children: ReactNode;
  /** `/read`、`/prayer` 首页：整列 flex 排版（渐隐与章页相同，见 `read-chapter-surfaces.css`） */
  scrollHome?: boolean;
  /** 叠加在 `.read-bible-parchment-scroll`（如窄栏 `read-bible-parchment-scroll--narrow`） */
  parchmentScrollClassName?: string;
  /** 叠加在 `.read-bible-parchment-column`（如目录页 `read-bible-parchment-column--catalog`） */
  parchmentColumnClassName?: string;
};

/**
 * 圣经 /read、探索与窄栏页共用：immersive 壳 + 羊皮卷滚动区。
 * 设置只留左上抽屉一处（字号 / 圣经版本 / 语言等，D-270）；章页与读经首页自带阅读设置胶囊。
 */
export function ScriptureChrome({
  children,
  scrollHome = false,
  parchmentScrollClassName,
  parchmentColumnClassName,
}: Props) {
  return (
    <ShellTemplateChromeLayout
        contentClassName="gap-0"
        appShellBackground={PRAYER_SHELL_FILL_LIGHT}
        immersive
      >
      <div className="read-bible-parchment-shell flex-1 text-amber-950 dark:text-stone-50">
        <div
          className={[
            "read-bible-parchment-scroll",
            scrollHome ? "read-bible-parchment-scroll--read-home" : "",
            parchmentScrollClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div
            className={[
              "read-bible-parchment-column read-bible-typography prayer-on-parchment",
              parchmentColumnClassName,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {children}
          </div>
        </div>
      </div>
    </ShellTemplateChromeLayout>
  );
}
