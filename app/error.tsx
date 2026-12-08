"use client";

import { useEffect } from "react";
import { FULL_PAGE_NOTICE_PRIMARY_STYLE, FullPageNotice } from "@/components/app-shell/FullPageNotice";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <FullPageNotice eyebrow="出了一点小问题" title="先歇一下，再试试" body="页面遇到了一点问题，刷新通常就能恢复。">
      <div style={{ marginTop: "0.5rem", display: "flex", gap: 12 }}>
        <button
          type="button"
          onClick={() => reset()}
          style={{ ...FULL_PAGE_NOTICE_PRIMARY_STYLE, border: "none", cursor: "pointer" }}
        >
          重试
        </button>
        <a
          href={WEB_APP_HOME_PATH}
          style={{
            display: "inline-flex",
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 999,
            padding: "0 24px",
            fontSize: 15,
            fontWeight: 600,
            color: "var(--ab-c-bark-850)",
            backgroundColor: "rgb(var(--ab-c-paper-50-rgb) / 0.88)",
            border: "1px solid rgba(154, 82, 6, 0.22)",
            textDecoration: "none",
          }}
        >
          回到首页
        </a>
      </div>
    </FullPageNotice>
  );
}
