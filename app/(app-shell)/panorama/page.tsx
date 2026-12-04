import { BiblePanoramaClient } from "@/components/panorama/BiblePanoramaClient";
import { sitePageTitle } from "@/lib/site-metadata-defaults";

export const metadata = {
  title: sitePageTitle("3D 圣经地图"),
};

export default function PanoramaPage() {
  return <BiblePanoramaClient />;
}
