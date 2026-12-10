"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { AuthParchmentFallback } from "@/components/auth/AuthParchmentFallback";
import { authLinkClass, authTitleClass } from "@/components/auth/authFormSurface";
import { EmailLoginForm } from "@/components/auth/EmailLoginForm";
import { useAskbibleUser } from "@/components/auth/AskbibleUserProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { AuthParchmentChrome } from "@/components/shell/AuthParchmentChrome";
import { sanitizeAuthNextPath } from "@/lib/auth/safe-auth-redirect";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

function LoginPageInner() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const safeNext = sanitizeAuthNextPath(rawNext);
  const backHref = rawNext ? safeNext : WEB_APP_HOME_PATH;
  const backLabel = rawNext
    ? locale === "en"
      ? "Back"
      : locale === "zh-TW"
        ? "返回"
        : "返回"
    : t("auth.backHome");

  const { bootstrapped, user } = useAskbibleUser();
  useEffect(() => {
    if (user) {
      router.replace(safeNext);
    }
  }, [user, router, safeNext]);

  if (!bootstrapped || user) {
    return <AuthParchmentFallback />;
  }

  return (
    <AuthParchmentChrome>
      <div className="narrow-parchment-root w-full px-1 py-8">
        <h1 className={authTitleClass}>{t("auth.pageTitle")}</h1>

        <div className="mt-8">
          <EmailLoginForm onSuccess={() => router.replace(safeNext)} />
        </div>

        <Link href={backHref} className={`mt-8 block text-center ${authLinkClass}`}>
          {backLabel}
        </Link>
      </div>
    </AuthParchmentChrome>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthParchmentFallback />}>
      <LoginPageInner />
    </Suspense>
  );
}
