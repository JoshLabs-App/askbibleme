import { defineConfig, searchForWorkspaceRoot } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { createHash } from "node:crypto";
import { patchCssModules } from "vite-css-modules";
import fs from "node:fs";
import path from "node:path";

const realNodeModules = (() => {
  try {
    return fs.realpathSync(path.join(import.meta.dirname, "node_modules"));
  } catch {
    return path.join(import.meta.dirname, "node_modules");
  }
})();

export default defineConfig({
  server: {
    fs: {
      allow: [searchForWorkspaceRoot(import.meta.dirname), realNodeModules],
    },
  },
  plugins: [
    patchCssModules({ exportMode: "default" }),
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  css: {
    modules: {
      generateScopedName(name: string, filename: string) {
        const relativePath = path.relative(import.meta.dirname, filename.replace(/\?.*$/, "")).replaceAll("\\", "/");
        return `_${name}_${createHash("sha256").update(relativePath).digest("hex").slice(0, 7)}`;
      },
    },
  },
});
