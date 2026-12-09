"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ABOUT_PAGE_COPY } from "@/components/about/about-page-copy";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { SITE_HOME_COPY, type SiteHomeVersionCopy } from "@/components/site/site-home-copy";
import { SiteLogoMark } from "@/components/site/SiteLogoMark";
import { SitePhoneLiveScreen } from "@/components/site/SitePhoneLiveScreen";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { APP_INSTALL_ANDROID_URL, APP_INSTALL_IOS_URL } from "@/lib/app-install-urls";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";
import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { isDisplayStandalone } from "@/lib/pwa/display-mode";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";
import "./site-home.css";

const LANGS: { locale: AppLocale; label: string }[] = [
  { locale: "zh-CN", label: "简体" },
  { locale: "zh-TW", label: "繁體" },
  { locale: "en", label: "EN" },
];

const DOWNLOAD_PAGE_PATH = "/download";
const APP_SCREEN_IMAGE_SRC = "/site/app-screen-home.webp";
const APP_ICON_SRC = "/branding/icon-512.png";
const PLATFORM_HOME_URL = "https://askbible.me/";

type EntryIconKind = "web" | "ios" | "play" | "apk" | "platform";

const ENTRY_MDI_ICON: Record<Exclude<EntryIconKind, "web" | "platform">, string> = {
  ios: "apple",
  play: "google-play",
  apk: "android",
};

function ChevronRightIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function PlatformHubIcon({ size }: { size: number }) {
  return (
    <svg
      className="site-home__entry-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </svg>
  );
}

function EntryIcon({ kind, size }: { kind: EntryIconKind; size: number }) {
  if (kind === "web") return <SiteLogoMark className="site-home__entry-icon" size={size} />;
  if (kind === "platform") return <PlatformHubIcon size={size} />;
  return <ShellMaterialCommunityIcon className="site-home__entry-icon" name={ENTRY_MDI_ICON[kind]} size={size} />;
}

function mapStrings<T>(value: T, fn: (text: string) => string): T {
  if (typeof value === "string") return fn(value) as T;
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, fn)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, mapStrings(item, fn)]),
    ) as T;
  }
  return value;
}

function VersionEntry({
  copy,
  href,
  icon,
  external = false,
}: {
  copy: SiteHomeVersionCopy;
  href: string;
  icon: EntryIconKind;
  external?: boolean;
}) {
  const inner = (
    <>
      <EntryIcon kind={icon} size={34} />
      <span className="site-home__version-text">
        <span className="site-home__version-title font-serif">{copy.title}</span>
        <span className="site-home__version-body">{copy.body}</span>
      </span>
      <span className="site-home__version-action" aria-hidden="true">
        <span>{copy.action}</span>
        <ChevronRightIcon size={14} />
      </span>
    </>
  );
  if (external) {
    return (
      <a className="site-home__version" href={href} target="_blank" rel="noopener noreferrer">
        {inner}
      </a>
    );
  }
  return (
    <Link className="site-home__version" href={href}>
      {inner}
    </Link>
  );
}

export function SiteHome() {
  const { locale, setLocale } = useLocale();
  const router = useRouter();
  const isEn = locale === "en";

  const { copy, about } = useMemo(() => {
    if (isEn) return { copy: SITE_HOME_COPY.en, about: ABOUT_PAGE_COPY.en };
    const zh = { copy: SITE_HOME_COPY["zh-CN"], about: ABOUT_PAGE_COPY["zh-CN"] };
    return locale === "zh-TW" ? mapStrings(zh, toZhTwText) : zh;
  }, [isEn, locale]);

  useEffect(() => {
    if (isDisplayStandalone()) router.replace(WEB_APP_HOME_PATH);
  }, [router]);

  useEffect(() => {
    const html = document.documentElement;
    const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const prevBg = html.style.backgroundColor;
    const prevMetas = metas.map((m) => m.getAttribute("content"));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const rootStyles = getComputedStyle(html);
      const bg = rootStyles.getPropertyValue("--ab-bg-site").trim();
      if (bg) {
        html.style.backgroundColor = bg;
        metas.forEach((m) => m.setAttribute("content", bg));
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      html.style.backgroundColor = prevBg;
      metas.forEach((m, i) => {
        const prev = prevMetas[i];
        if (prev != null) m.setAttribute("content", prev);
      });
    };
  }, []);

  return (
    <div className={`site-home${isEn ? " site-home--en" : ""}`}>
      <div className="site-home__wrap">
        <header className="site-home__top">
          <span className="site-home__brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={APP_ICON_SRC} alt="" width={30} height={30} />
            <span>{getAskBibleBrandName(locale)}</span>
          </span>
          <div className="site-home__langs" role="group" aria-label={copy.languageLabel}>
            {LANGS.map((item) => (
              <button
                key={item.locale}
                type="button"
                className="site-home__lang"
                aria-pressed={locale === item.locale}
                onClick={() => setLocale(item.locale)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main>
          <section className="site-home__hero">
            <div className="site-home__hero-text">
              <a className="site-home__platform-pill" href={PLATFORM_HOME_URL}>
                <span>{copy.platformBadge}</span>
                <ChevronRightIcon size={13} />
              </a>
              <div className="site-home__rule" aria-hidden="true" />
              <h1 className="site-home__title font-serif">{copy.heroTitle}</h1>
              <p className="site-home__sub">{copy.heroSub}</p>
              <div className="site-home__stores-block">
                <div className="site-home__stores">
                  <Link className="site-home__store site-home__store--primary" href={WEB_APP_HOME_PATH}>
                    <EntryIcon kind="web" size={26} />
                    <span className="site-home__store-text">
                      <span className="site-home__store-name">{copy.ctaWeb}</span>
                      <span className="site-home__store-sub">{copy.storeWebSub}</span>
                    </span>
                  </Link>
                  <a className="site-home__store" href={APP_INSTALL_IOS_URL} target="_blank" rel="noopener noreferrer">
                    <EntryIcon kind="ios" size={26} />
                    <span className="site-home__store-text">
                      <span className="site-home__store-name">App Store</span>
                      <span className="site-home__store-sub">{copy.storeIosSub}</span>
                    </span>
                  </a>
                  <a className="site-home__store" href={APP_INSTALL_ANDROID_URL} target="_blank" rel="noopener noreferrer">
                    <EntryIcon kind="play" size={26} />
                    <span className="site-home__store-text">
                      <span className="site-home__store-name">Google Play</span>
                      <span className="site-home__store-sub">{copy.storePlaySub}</span>
                    </span>
                  </a>
                  <Link className="site-home__store" href={DOWNLOAD_PAGE_PATH}>
                    <EntryIcon kind="apk" size={26} />
                    <span className="site-home__store-text">
                      <span className="site-home__store-name">{copy.storeApkName}</span>
                      <span className="site-home__store-sub">{copy.storeApkSub}</span>
                    </span>
                  </Link>
                </div>
                <p className="site-home__stores-note">{copy.storesAndroidNote}</p>
              </div>
            </div>
            <div className="site-home__phone">
              <SitePhoneLiveScreen posterSrc={APP_SCREEN_IMAGE_SRC} alt={copy.phoneAlt} />
            </div>
          </section>

          <section className="site-home__quote">
            <p className="site-home__quote-main font-serif">{copy.quote}</p>
            <p className="site-home__quote-note">{copy.quoteNote}</p>
          </section>

          <section className="site-home__section" aria-labelledby="site-home-beliefs">
            <h2 id="site-home-beliefs" className="site-home__heading font-serif">
              {copy.beliefsHeading}
            </h2>
            <p className="site-home__intro">{copy.beliefsIntro}</p>
            <ol className="site-home__principles">
              {about.principles.map((item, index) => (
                <li key={item.title} className="site-home__principle">
                  <span className="site-home__num" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="site-home__item-title font-serif">{item.title}</h3>
                  <p className="site-home__item-body">{item.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="site-home__section" aria-labelledby="site-home-companion">
            <h2 id="site-home-companion" className="site-home__heading font-serif">
              {about.highlightsHeading}
            </h2>
            <div className="site-home__highlights">
              {about.highlights.map((item) => (
                <article key={item.title}>
                  <span className="site-home__eyebrow">{item.eyebrow}</span>
                  <h3 className="site-home__item-title font-serif">{item.title}</h3>
                  <p className="site-home__item-body">{item.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="site-home__section" aria-labelledby="site-home-not">
            <h2 id="site-home-not" className="site-home__heading font-serif">
              {about.notHeading}
            </h2>
            <p className="site-home__intro">{about.notIntro}</p>
            <ul className="site-home__nots">
              {about.notItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section id="versions" className="site-home__section" aria-labelledby="site-home-versions">
            <h2 id="site-home-versions" className="site-home__heading font-serif">
              {copy.versionsHeading}
            </h2>
            <p className="site-home__intro">{copy.versionsIntro}</p>
            <div className="site-home__versions">
              <VersionEntry copy={copy.versionWeb} href={WEB_APP_HOME_PATH} icon="web" />
              <VersionEntry copy={copy.versionIos} href={APP_INSTALL_IOS_URL} icon="ios" external />
              <VersionEntry copy={copy.versionPlay} href={APP_INSTALL_ANDROID_URL} icon="play" external />
              <VersionEntry copy={copy.versionApk} href={DOWNLOAD_PAGE_PATH} icon="apk" />
            </div>
            <p className="site-home__closing">{about.closing}</p>
          </section>

          <section className="site-home__section" aria-labelledby="site-home-platform">
            <h2 id="site-home-platform" className="site-home__heading font-serif">
              {copy.platformHeading}
            </h2>
            <p className="site-home__intro">{copy.platformIntro}</p>
            <div className="site-home__versions site-home__versions--single">
              <VersionEntry copy={copy.platformCard} href={PLATFORM_HOME_URL} icon="platform" external />
            </div>
          </section>
        </main>

        <footer className="site-home__footer">
          <nav>
            <a href={PLATFORM_HOME_URL}>{copy.footerPlatform}</a>
            <Link href={DOWNLOAD_PAGE_PATH}>{copy.footerDownload}</Link>
            <Link href="/about">{copy.footerAbout}</Link>
            <Link href="/feedback">{about.footerFeedback}</Link>
            <Link href="/privacy">{about.footerPrivacy}</Link>
          </nav>
          <span>© {getAskBibleBrandName(locale)}</span>
        </footer>
      </div>
    </div>
  );
}
