import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "../node_modules/tailwindcss/lib/index.js";
import autoprefixer from "../node_modules/autoprefixer/lib/autoprefixer.js";
import baseTailwindConfig from "../tailwind.config.ts";
import { viewportFallback } from "../scripts/postcss-viewport-fallback.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

export default {
  plugins: [
    tailwindcss({
      ...baseTailwindConfig,
      content: [
        path.join(repoRoot, "components/**/*.{js,ts,jsx,tsx,mdx}"),
        path.join(repoRoot, "app/**/*.{js,ts,jsx,tsx,mdx}"),
        path.join(repoRoot, "lib/**/*.{js,ts,jsx,tsx}"),
        path.join(repoRoot, "hooks/**/*.{js,ts,jsx,tsx}"),
        path.join(__dirname, "src/**/*.{js,ts,jsx,tsx}"),
        path.join(__dirname, "index.html"),
      ],
    }),
    // U-9 / D-374：@container app 与 cq 单位给旧 WebView 补 @media / vh 兜底
    viewportFallback(),
    autoprefixer(),
  ],
};
