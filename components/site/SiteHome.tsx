"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { ABOUT_PAGE_COPY } from "@/components/about/about-page-copy";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { SITE_HOME_COPY, type SiteHomeVersionCopy } from "@/components/site/site-home-copy";
import { SiteLogoMark } from "@/components/site/SiteLogoMark";
import { SitePhoneLiveScreen } from "@/components/site/SitePhoneLiveScreen";
import { SitePhoneSlides } from "@/components/site/SitePhoneShowcase";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { APP_INSTALL_ANDROID_URL, APP_INSTALL_IOS_URL } from "@/lib/app-install-urls";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";
import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { isDisplayStandalone } from "@/lib/pwa/display-mode";
import {
  SIBLING_CHADAO_IOS_URL,
  SIBLING_CHADAO_URL,
  SIBLING_KANDAO_ANDROID_URL,
  SIBLING_KANDAO_URL,
  SIBLING_TINGDAO_ANDROID_URL,
  SIBLING_TINGDAO_IOS_URL,
  SIBLING_TINGDAO_URL,
  SIBLING_TOVCORE_ANDROID_URL,
  SIBLING_TOVCORE_URL,
} from "@/lib/sibling-app-urls";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";
import "./site-home.css";

const LANGS: { locale: AppLocale; label: string }[] = [
  { locale: "zh-CN", label: "简体" },
  { locale: "zh-TW", label: "繁體" },
  { locale: "en", label: "EN" },
];

/** 安卓安装包走自己站上的下载页（地址印在分享图上，见 DECISIONS 2026-09-23） */
const ANDROID_APK_PAGE_PATH = "/app";

const APP_SCREEN_IMAGE_SRC = "/site/app-screen-home.webp";

type EntryIconKind = "web" | "ios" | "play" | "apk" | "youtube";

const ENTRY_MDI_ICON: Record<Exclude<EntryIconKind, "web">, string> = {
  ios: "apple",
  play: "google-play",
  apk: "android",
  youtube: "youtube",
};

type SiteAppId = "askbible" | "tingdao" | "chadao" | "kandao" | "tovcore";

const SITE_APP_ORDER: SiteAppId[] = ["askbible", "tingdao", "chadao", "kandao", "tovcore"];

const APP_AUTO_ROTATE_MS = 6500;

const SITE_APP_ICON: Record<SiteAppId, string> = {
  askbible: "/branding/icon-512.png",
  tingdao: "/site/sibling-tingdao.png",
  chadao: "/site/sibling-chadao.png",
  kandao: "/site/sibling-kandao.png",
  tovcore: "/site/sibling-tovcore.png",
};

const screens = (name: string) => [1, 2, 3, 4].map((n) => `/site/${name}-screen-${n}.webp`);
const TINGDAO_SCREENS = screens("tingdao");
const CHADAO_SCREENS = screens("chadao");
const KANDAO_SCREENS = screens("kandao");
const TOVCORE_SCREENS = screens("tovcore");

type SiblingEntry = { href: string; icon: EntryIconKind | { src: string } };

const SIBLING_ENTRIES: Record<Exclude<SiteAppId, "askbible">, SiblingEntry[]> = {
  tingdao: [
    { href: SIBLING_TINGDAO_IOS_URL, icon: "ios" },
    { href: SIBLING_TINGDAO_URL, icon: { src: SITE_APP_ICON.tingdao } },
    { href: SIBLING_TINGDAO_ANDROID_URL, icon: "apk" },
  ],
  chadao: [
    { href: SIBLING_CHADAO_IOS_URL, icon: "ios" },
    { href: SIBLING_CHADAO_URL, icon: "apk" },
  ],
  kandao: [
    { href: SIBLING_KANDAO_URL, icon: { src: SITE_APP_ICON.kandao } },
    { href: SIBLING_KANDAO_ANDROID_URL, icon: "apk" },
  ],
  tovcore: [
    { href: SIBLING_TOVCORE_URL, icon: { src: SITE_APP_ICON.tovcore } },
    { href: SIBLING_TOVCORE_ANDROID_URL, icon: "apk" },
  ],
};

function EntryIcon({ kind, size }: { kind: EntryIconKind | { src: string }; size: number }) {
  if (kind === "web") return <SiteLogoMark className="site-home__entry-icon" size={size} />;
  if (typeof kind !== "string") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="site-home__entry-icon site-home__entry-icon--app" src={kind.src} alt="" width={size} height={size} />
    );
  }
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
  icon: EntryIconKind | { src: string };
  external?: boolean;
}) {
  const inner = (
    <>
      <EntryIcon kind={icon} size={34} />
      <span className="site-home__version-text">
        <span className="site-home__version-title font-serif">{copy.title}</span>
        <span className="site-home__version-body">{copy.body}</span>
      </span>
      <span className="site-home__version-action" aria-hidden>
        {copy.action} →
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
  const [app, setApp] = useState<SiteAppId>("askbible");
  const [autoRotate, setAutoRotate] = useState(true);
  const [heroHeld, setHeroHeld] = useState(false);
  const [heroInView, setHeroInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [shown, setShown] = useState<Record<SiteAppId, boolean>>({
    askbible: true,
    tingdao: false,
    chadao: false,
    kandao: false,
    tovcore: false,
  });
  const heroRef = useRef<HTMLElement>(null);
  const rotating = autoRotate && !heroHeld && heroInView && !reducedMotion;

  const { copy, about } = useMemo(() => {
    if (isEn) return { copy: SITE_HOME_COPY.en, about: ABOUT_PAGE_COPY.en };
    const zh = { copy: SITE_HOME_COPY["zh-CN"], about: ABOUT_PAGE_COPY["zh-CN"] };
    return locale === "zh-TW" ? mapStrings(zh, toZhTwText) : zh;
  }, [isEn, locale]);

  const appTabs: Record<SiteAppId, string> = {
    askbible: copy.appTabAskbible,
    tingdao: copy.heroTingdao.tab,
    chadao: copy.heroChadao.tab,
    kandao: copy.heroKandao.tab,
    tovcore: copy.heroTovcore.tab,
  };
  const sibling =
    app === "tingdao"
      ? copy.heroTingdao
      : app === "chadao"
        ? copy.heroChadao
        : app === "kandao"
          ? copy.heroKandao
          : app === "tovcore"
            ? copy.heroTovcore
            : null;

  useEffect(() => {
    setShown((cur) => (cur[app] ? cur : { ...cur, [app]: true }));
  }, [app]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setHeroInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setApp((cur) => SITE_APP_ORDER[(SITE_APP_ORDER.indexOf(cur) + 1) % SITE_APP_ORDER.length]);
    }, APP_AUTO_ROTATE_MS);
    return () => window.clearInterval(id);
  }, [rotating]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      for (const src of [TINGDAO_SCREENS[0], CHADAO_SCREENS[0], KANDAO_SCREENS[0], TOVCORE_SCREENS[0]]) {
        new Image().src = src;
      }
    }, 2500);
    return () => window.clearTimeout(id);
  }, []);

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
            <img src={SITE_APP_ICON.askbible} alt="" width={30} height={30} />
            {getAskBibleBrandName(locale)}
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
          <section
            ref={heroRef}
            className="site-home__hero"
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setHeroHeld(true);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setHeroHeld(false);
            }}
            onFocus={() => setHeroHeld(true)}
            onBlur={() => setHeroHeld(false)}
          >
            <div className="site-home__hero-text">
              <div
                className="site-home__apps"
                role="tablist"
                aria-label={copy.appsLabel}
                data-rotating={rotating ? "1" : "0"}
                style={{ "--sh-rotate-ms": `${APP_AUTO_ROTATE_MS}ms` } as CSSProperties}
              >
                {SITE_APP_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    className="site-home__app"
                    aria-selected={app === id}
                    onClick={() => {
                      setAutoRotate(false);
                      setApp(id);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={SITE_APP_ICON[id]} alt="" width={44} height={44} loading="lazy" decoding="async" />
                    <span>{appTabs[id]}</span>
                  </button>
                ))}
              </div>
              <div className="site-home__rule" aria-hidden />
              <h1 key={`title-${app}`} className="site-home__title font-serif">
                {sibling ? sibling.title : copy.heroTitle}
              </h1>
              <p key={`sub-${app}`} className="site-home__sub">
                {sibling ? sibling.sub : copy.heroSub}
              </p>
              {sibling && app !== "askbible" ? (
                <div key={`stores-${app}`} className="site-home__stores-block">
                  <div className={`site-home__stores${sibling.entries.length === 1 ? " site-home__stores--one" : ""}`}>
                    {SIBLING_ENTRIES[app].map((entry, i) => (
                      <a
                        key={entry.href}
                        className={`site-home__store${i === 0 ? " site-home__store--primary" : ""}`}
                        href={entry.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <EntryIcon kind={entry.icon} size={26} />
                        <span className="site-home__store-text">
                          <span className="site-home__store-name">{sibling.entries[i]?.name}</span>
                          <span className="site-home__store-sub">{sibling.entries[i]?.sub}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                  {sibling.note ? <p className="site-home__stores-note">{sibling.note}</p> : null}
                </div>
              ) : (
                <div key="stores-askbible" className="site-home__stores-block">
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
                    <Link className="site-home__store" href={ANDROID_APK_PAGE_PATH}>
                      <EntryIcon kind="apk" size={26} />
                      <span className="site-home__store-text">
                        <span className="site-home__store-name">{copy.storeApkName}</span>
                        <span className="site-home__store-sub">{copy.storeApkSub}</span>
                      </span>
                    </Link>
                  </div>
                  <p className="site-home__stores-note">{copy.storesAndroidNote}</p>
                </div>
              )}
            </div>
            <div className="site-home__phone">
              <div className="site-home__phone-stack">
                <div className="site-home__phone-layer" data-on={app === "askbible" ? "1" : "0"}>
                  <SitePhoneLiveScreen posterSrc={APP_SCREEN_IMAGE_SRC} alt={copy.phoneAlt} />
                </div>
                {shown.tingdao || app === "tingdao" ? (
                  <div className="site-home__phone-layer" data-on={app === "tingdao" ? "1" : "0"}>
                    <SitePhoneSlides
                      slides={TINGDAO_SCREENS}
                      href={SIBLING_TINGDAO_URL}
                      alt={copy.heroTingdao.phoneAlt}
                      active={app === "tingdao"}
                    />
                  </div>
                ) : null}
                {shown.chadao || app === "chadao" ? (
                  <div className="site-home__phone-layer" data-on={app === "chadao" ? "1" : "0"}>
                    <SitePhoneSlides
                      slides={CHADAO_SCREENS}
                      href={SIBLING_CHADAO_URL}
                      alt={copy.heroChadao.phoneAlt}
                      active={app === "chadao"}
                    />
                  </div>
                ) : null}
                {shown.kandao || app === "kandao" ? (
                  <div className="site-home__phone-layer" data-on={app === "kandao" ? "1" : "0"}>
                    <SitePhoneSlides
                      slides={KANDAO_SCREENS}
                      href={SIBLING_KANDAO_URL}
                      alt={copy.heroKandao.phoneAlt}
                      active={app === "kandao"}
                    />
                  </div>
                ) : null}
                {shown.tovcore || app === "tovcore" ? (
                  <div className="site-home__phone-layer" data-on={app === "tovcore" ? "1" : "0"}>
                    <SitePhoneSlides
                      slides={TOVCORE_SCREENS}
                      href={SIBLING_TOVCORE_URL}
                      alt={copy.heroTovcore.phoneAlt}
                      active={app === "tovcore"}
                    />
                  </div>
                ) : null}
              </div>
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
                  <span className="site-home__num" aria-hidden>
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
              <VersionEntry copy={copy.versionApk} href={ANDROID_APK_PAGE_PATH} icon="apk" />
            </div>
            <p className="site-home__closing">{about.closing}</p>
          </section>

          <section className="site-home__section" aria-labelledby="site-home-siblings">
            <h2 id="site-home-siblings" className="site-home__heading font-serif">
              {copy.siblingsHeading}
            </h2>
            <p className="site-home__intro">{copy.siblingsIntro}</p>
            <div className="site-home__versions site-home__versions--single">
              <VersionEntry copy={copy.siblingTingdao} href={SIBLING_TINGDAO_URL} icon={{ src: SITE_APP_ICON.tingdao }} external />
              <VersionEntry copy={copy.siblingChadao} href={SIBLING_CHADAO_URL} icon={{ src: "/site/sibling-chadao.png" }} external />
              <VersionEntry copy={copy.siblingKandao} href={SIBLING_KANDAO_URL} icon={{ src: SITE_APP_ICON.kandao }} external />
              <VersionEntry copy={copy.siblingTovcore} href={SIBLING_TOVCORE_URL} icon={{ src: SITE_APP_ICON.tovcore }} external />
            </div>
          </section>
        </main>

        <footer className="site-home__footer">
          <nav>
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
