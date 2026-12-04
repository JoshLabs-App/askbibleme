"use client";

import siblingCatalog from "@/data/sibling-apps/apps.json";
import { decorateSiblingAppSsoUrl, readStoredAskbibleWebSession } from "@/lib/askbible-web-auth-client";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { AppLocale } from "@/lib/i18n/config";

type LocalizedMap = Record<string, string>;

type SiblingAppEntry = {
  id: string;
  icon?: string;
  name: LocalizedMap;
  tagline: LocalizedMap;
  ios?: string;
  googlePlay?: string;
  android?: string;
  web?: string;
};

const LOCAL_SIBLING_ICONS: Record<string, string> = {
  tingdao: "/site/sibling-tingdao.png",
  chadao: "/site/sibling-chadao.png",
  kandao: "/site/sibling-kandao.png",
  tovcore: "/site/sibling-tovcore.png",
};

function pickLocalized(map: LocalizedMap | undefined, locale: AppLocale): string {
  if (!map) return "";
  return map[locale] ?? map["zh-CN"] ?? map.en ?? "";
}

/**
 * 探索页「同系列软件推荐下载」轻模块：
 * 真源复用 `data/sibling-apps/apps.json`（遵守 D-42 过滤掉 askbible 自身），
 * 图标优先读本地 `/site/sibling-*.png` 保证离线与秒开。
 */
export function ExploreSiblingAppsCard() {
  const { locale } = useLocale();
  const page = siblingCatalog.page as Record<string, LocalizedMap>;
  const apps = (siblingCatalog.apps as SiblingAppEntry[]).filter((item) => item.id !== "askbible");

  if (apps.length === 0) return null;

  const heading =
    locale === "en"
      ? "More Apps"
      : locale === "zh-TW"
        ? "系列軟體"
        : "系列软件";
  const iosLabel = pickLocalized(page.appStore, locale) || "App Store";
  const playLabel = pickLocalized(page.googlePlay, locale) || "Google Play";
  const androidLabel = pickLocalized(page.android, locale) || "Android";
  const webLabel = pickLocalized(page.web, locale) || "Web";

  return (
    <section className="explore-light-module" aria-label={heading}>
      <div className="explore-light-module-head">
        <h2 className="explore-light-module-title">{heading}</h2>
      </div>

      <div className="explore-sibling-card">
        {apps.map((app, index) => {
          const name = pickLocalized(app.name, locale);
          const tagline = pickLocalized(app.tagline, locale);
          const iconSrc = LOCAL_SIBLING_ICONS[app.id] ?? app.icon ?? "";

          const links: { label: string; href: string; primary?: boolean }[] = [];
          if (app.ios) links.push({ label: iosLabel, href: app.ios, primary: true });
          if (app.googlePlay) links.push({ label: playLabel, href: app.googlePlay, primary: links.length === 0 });
          if (app.android) links.push({ label: androidLabel, href: app.android, primary: links.length === 0 });
          if (app.web) {
            const webHref =
              (app.id === "tingdao" || app.id === "chadao" || app.id === "kandao") && !app.web.includes("from=")
                ? `${app.web}${app.web.includes("?") ? "&" : "?"}from=askbible`
                : app.web;
            links.push({ label: webLabel, href: webHref, primary: links.length === 0 });
          }

          return (
            <div
              key={app.id}
              className={[
                "explore-sibling-row",
                index > 0 ? "explore-sibling-row--divided" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt=""
                  width={42}
                  height={42}
                  loading="lazy"
                  decoding="async"
                  className="explore-sibling-icon"
                />
              ) : null}

              <div className="explore-sibling-body">
                <div className="explore-sibling-title">{name}</div>
                <p className="explore-sibling-desc">{tagline}</p>
                {links.length > 0 ? (
                  <div className="explore-sibling-actions">
                    {links.map((link) => (
                      <a
                        key={`${app.id}-${link.label}`}
                        href={link.href}
                        onClick={(ev) => {
                          if (!readStoredAskbibleWebSession()) return;
                          if (link.href.includes("apps.apple.com") || link.href.includes("play.google.com")) return;
                          ev.preventDefault();
                          void decorateSiblingAppSsoUrl(link.href).then((url) => {
                            window.open(url, "_blank", "noopener,noreferrer");
                          });
                        }}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={[
                          "explore-sibling-pill",
                          link.primary ? "explore-sibling-pill--primary" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
