"use client";

import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { rebaseMediaUrl } from "@/lib/endpoints";
import { useEndpointBase } from "@/lib/endpoints/use-endpoint-base";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { StaticParchmentPageFooter } from "@/components/shell/StaticParchmentPageFooter";
import {
  APP_INSTALL_ANDROID_APK_URL,
  APP_INSTALL_ANDROID_URL,
  APP_INSTALL_IOS_URL,
} from "@/lib/app-install-urls";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

const LOGO_GOLD = "#ffb101";

type Platform = "ios" | "android" | "other";

type PlatformGuide = {
  id: Platform;
  eyebrow: string;
  title: string;
  intro: string;
  steps: string[];
  actionLabel: string;
  href: string;
  external?: boolean;
  secondaryLabel?: string;
  secondaryHref?: string;
  /** 按钮前的图标（MDI 名）：苹果 / Google Play / 安卓 */
  actionIcon: string;
  secondaryIcon?: string;
};

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

function PlatformCard({ guide }: { guide: PlatformGuide }) {
  return (
    <section className="rounded-[var(--ab-radius-card)] border border-ab-amber-800/[0.2] bg-ab-paper-50/[0.92] px-4 py-5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ab-umber-700/[0.55]">
        {guide.eyebrow}
      </p>
      <h2 className="mt-2 font-serif text-[1.15rem] font-medium tracking-[0.02em] text-[var(--ab-c-bark-850)]">
        {guide.title}
      </h2>
      <p className="mt-3 text-[15px] leading-[1.75] text-ab-bark-850/[0.76]">{guide.intro}</p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-[1.75] text-ab-bark-850/[0.78] marker:text-ab-umber-700/[0.35]">
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <a
        href={guide.href}
        {...(guide.external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
        className="mt-6 inline-flex w-full items-center justify-center rounded-full border border-ab-amber-800/[0.22] bg-ab-paper-50/[0.88] px-4 py-3 text-[15px] font-semibold text-[var(--ab-c-bark-850)] transition hover:border-ab-amber-800/[0.32] active:scale-[0.99]"
      >
        <ShellMaterialCommunityIcon name={guide.actionIcon} size={20} className="mr-2" />
        {guide.actionLabel}
      </a>
      {guide.secondaryLabel && guide.secondaryHref ? (
        <a
          href={guide.secondaryHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex w-full items-center justify-center rounded-full border border-ab-amber-800/[0.14] bg-transparent px-4 py-3 text-[14px] font-medium text-ab-bark-850/[0.72] transition hover:border-ab-amber-800/[0.28] hover:text-[var(--ab-c-bark-850)] active:scale-[0.99]"
        >
          {guide.secondaryIcon ? (
            <ShellMaterialCommunityIcon name={guide.secondaryIcon} size={18} className="mr-2" />
          ) : null}
          {guide.secondaryLabel}
        </a>
      ) : null}
    </section>
  );
}

export function AppInstallGuidePage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const isZh = !isEn;
  const zhText = (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text);
  const brandName = getAskBibleBrandName(locale);
  const [platform, setPlatform] = useState<Platform>("other");
  // 防封换线：APK 直链跟着当前通的 media 线路走
  const mediaBase = useEndpointBase("media");

  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  const guides = useMemo((): PlatformGuide[] => {
    const ios: PlatformGuide = {
      id: "ios",
      eyebrow: isZh ? "iPhone / iPad" : "iPhone / iPad",
      title: isZh ? zhText("从 App Store 安装") : "Install from the App Store",
      intro: isZh
        ? zhText("寻到（AskBible）已在 App Store 上架。可直接下载正式版，并在 App Store 中接收更新。")
        : "AskBible.me is live on the App Store. Download the release build and receive updates there.",
      steps: isZh
        ? [
            zhText("点击下方按钮打开 App Store 页面。"),
            zhText("点击「获取」或「下载」完成安装。"),
            zhText("安装后打开 App，即可安静回到经文。"),
          ]
        : [
            "Tap the button below to open the App Store listing.",
            "Tap Get or Download to install.",
            "Open the app when installation finishes.",
          ],
      actionLabel: isZh ? zhText("前往 App Store") : "Open App Store",
      href: APP_INSTALL_IOS_URL,
      actionIcon: "apple",
      external: true,
    };

    const android: PlatformGuide = {
      id: "android",
      eyebrow: isZh ? "Android" : "Android",
      title: isZh ? zhText("从 Google Play 安装") : "Install from Google Play",
      intro: isZh
        ? zhText("寻到（AskBible）已在 Google Play 上架。可直接下载正式版；如所在地区无法访问 Google Play，也可在下方直接下载安装包（APK）手动安装。")
        : "AskBible.me is live on Google Play. Download the release build there, or install the APK directly below if Google Play isn't available where you are.",
      steps: isZh
        ? [
            zhText("点击下方按钮打开 Google Play 页面。"),
            zhText("点击「安装」完成下载。"),
            zhText("安装后打开 App，即可安静回到经文。"),
          ]
        : [
            "Tap the button below to open the Google Play listing.",
            "Tap Install to download.",
            "Open the app when installation finishes.",
          ],
      actionLabel: isZh ? zhText("前往 Google Play") : "Open Google Play",
      href: APP_INSTALL_ANDROID_URL,
      actionIcon: "google-play",
      external: true,
      secondaryLabel: isZh ? zhText("下载最新版安装包（与商店版二选一）") : "Download the latest APK (instead of the store version)",
      secondaryHref: rebaseMediaUrl(APP_INSTALL_ANDROID_APK_URL, mediaBase),
      secondaryIcon: "android",
    };

    if (platform === "android") return [android, ios];
    return [ios, android];
  }, [isZh, locale, mediaBase, platform]);

  return (
    <div className="narrow-parchment-root select-text">
      <header className="border-b border-ab-amber-800/[0.12] pb-8 text-center">
        <div
          className="mx-auto flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-[18px] border border-ab-amber-800/[0.14] shadow-[0_8px_24px_-12px_rgb(var(--ab-c-bark-800-rgb)/0.14)]"
          style={{ backgroundColor: LOGO_GOLD }}
        >
          <Image
            src="/branding/app-icon.png"
            alt={brandName}
            width={72}
            height={72}
            className="h-full w-full object-cover"
            priority
          />
        </div>
        <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-ab-umber-700/[0.62]">
          {isZh ? zhText("安装 App") : "Install the app"}
        </p>
        <h1 className="mt-3 text-[18px] font-semibold tracking-[0.04em] text-ab-umber-700">
          {brandName}
        </h1>
        <div className="mx-auto mt-2 h-px w-[86px]" style={{ backgroundColor: "rgb(var(--ab-c-gold-rgb) / 0.62)" }} />
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-[1.75] text-ab-bark-850/[0.76]">
          {isZh
            ? zhText("安静回到经文的入口。请选择你的设备，按步骤安装 App。")
            : "A quiet entry back into Scripture. Choose your device and follow the steps below."}
        </p>
      </header>

      <div className="mt-10 space-y-2.5">
        {guides.map((guide) => (
          <PlatformCard key={guide.id} guide={guide} />
        ))}
      </div>

      <p className="mt-8 text-center text-[14px] leading-relaxed text-ab-bark-850/[0.68]">
        {isZh
          ? zhText("如有安装或使用问题，欢迎通过反馈页告诉我们。")
          : "If you run into install or usage issues, we welcome your feedback."}
      </p>

      <div className="mt-8 flex flex-col items-stretch gap-3">
        <Link
          href="/about"
          className="inline-flex min-h-[50px] items-center justify-center rounded-full px-5 text-[15px] font-bold tracking-[0.02em] text-ab-paper-50 transition hover:brightness-[0.98] active:scale-[0.99]"
          style={{ backgroundColor: LOGO_GOLD }}
        >
          {isZh ? zhText("了解寻到") : "About AskBible.me"}
        </Link>
      </div>

      <StaticParchmentPageFooter />
    </div>
  );
}
