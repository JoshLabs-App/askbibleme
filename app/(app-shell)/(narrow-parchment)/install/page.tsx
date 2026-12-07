import { AppInstallGuidePage } from "@/components/install/AppInstallGuidePage";
import { NarrowParchmentChrome } from "@/components/shell/NarrowParchmentChrome";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";

const BRAND = getAskBibleBrandName("zh-CN");

export const metadata = {
  title: `安装 App | ${BRAND}`,
  description:
    "寻到（AskBible.me）安装引导：iOS App Store 下载与 Android 试用版邮件申请。",
};

export default function InstallPage() {
  return (
    <NarrowParchmentChrome>
      <AppInstallGuidePage />
    </NarrowParchmentChrome>
  );
}
