import Link from "next/link";
import { FULL_PAGE_NOTICE_PRIMARY_STYLE, FullPageNotice } from "@/components/app-shell/FullPageNotice";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

export default function NotFound() {
  return (
    <FullPageNotice eyebrow="404" title="这里没有经文" body="这个页面不存在，或者已经挪走了。">
      <Link
        href={WEB_APP_HOME_PATH}
        style={{ ...FULL_PAGE_NOTICE_PRIMARY_STYLE, marginTop: "0.5rem", textDecoration: "none" }}
      >
        回到首页
      </Link>
    </FullPageNotice>
  );
}
