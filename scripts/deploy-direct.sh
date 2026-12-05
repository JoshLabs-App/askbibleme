#!/usr/bin/env bash
# 本机构建唯一纯静态内核（kernel/）与边缘薄 SEO Worker（workers/askbible-edge），直发正式站 askbible-web（askbible.me）。
# 禁止云端自动构建；同步上传 R2 v3/app-pack/ 供已装 iOS/Android 客户端静默无感热更。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ "${1:-}" = --remote ]; then
  echo '禁止云端构建，请使用本机构建并直发 Cloudflare Workers。' >&2
  exit 1
fi

# 门禁：模块边界 / 文件体积，未过不上线
node scripts/check-boundaries.mjs

REF="${1:-main}"
git fetch -q origin "$REF"
SHA="$(git rev-parse "origin/$REF")"

if [ ! -d node_modules ] || ! git show "$SHA:package-lock.json" | cmp -s - package-lock.json; then
  echo '本地依赖与发布提交不一致；请先补齐依赖。不会回退云端构建。' >&2
  exit 1
fi

REAL_NM="$(cd "$ROOT/node_modules" && pwd -P)"
REAL_KERNEL_NM="$(cd "$ROOT/kernel/node_modules" && pwd -P)"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/askbible-edge-deploy.XXXXXX")"
cleanup() {
  local status=$?
  if [ "$status" -eq 0 ]; then
    rm -rf "$TMP"
  else
    echo "发布未完成，保留本地产物供排查：$TMP" >&2
  fi
}
trap cleanup EXIT

git archive "$SHA" -- . | tar -x -C "$TMP"
find "$TMP" -type l -delete
cd "$TMP"

if [ "$(uname -s)" = Darwin ]; then
  cp -cR "$REAL_NM" node_modules
  cp -cR "$REAL_KERNEL_NM" kernel/node_modules
else
  cp -a "$REAL_NM" node_modules
  cp -a "$REAL_KERNEL_NM" kernel/node_modules
fi

export NEXT_PUBLIC_APP_BUILD_ID="$SHA"
export NODE_ENV=production
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-652050e08d4a384c7cbe975ea02fb52c}"
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] && [ -f "$HOME/.config/cloudflare/token" ]; then
  CLOUDFLARE_API_TOKEN="$(tr -d '[:space:]' < "$HOME/.config/cloudflare/token")"
  export CLOUDFLARE_API_TOKEN
fi

echo "1/4 本机构建静态数据与唯一静态内核 $REF @ $SHA …"
STAMP="$(date -u +%Y%m%d)-${SHA:0:7}"
# 若本地已生成过未变动的经文静态分片，APFS 0ms 瞬时克隆复用，免去每次重拆 69MB 经文与 22MB SQLite
if [ -d "$ROOT/public/scripture" ] && [ -d "$ROOT/public/scripture/_search" ] && [ -d "$ROOT/public/xrefs" ] && [ -d "$ROOT/public/read/info-edition" ] && [ "$(uname -s)" = Darwin ]; then
  mkdir -p public/read public/data
  cp -cR "$ROOT/public/scripture" public/scripture
  cp -cR "$ROOT/public/xrefs" public/xrefs
  [ -d "$ROOT/public/data/historical-creeds" ] && cp -cR "$ROOT/public/data/historical-creeds" public/data/historical-creeds
  [ -d "$ROOT/public/data/chapter-segments" ] && cp -cR "$ROOT/public/data/chapter-segments" public/data/chapter-segments
  [ -d "$ROOT/public/data/bible-reading-plans" ] && cp -cR "$ROOT/public/data/bible-reading-plans" public/data/bible-reading-plans
  [ -d "$ROOT/public/data/static-bundles" ] && cp -cR "$ROOT/public/data/static-bundles" public/data/static-bundles
  [ -d "$ROOT/public/data/resource-packs" ] && cp -cR "$ROOT/public/data/resource-packs" public/data/resource-packs
  [ -d "$ROOT/public/read/info-edition" ] && cp -cR "$ROOT/public/read/info-edition" public/read/info-edition
  [ -d "$ROOT/public/read/companion" ] && cp -cR "$ROOT/public/read/companion" public/read/companion
  [ -d "$ROOT/public/v2" ] && cp -cR "$ROOT/public/v2" public/v2
  node scripts/write-app-build-meta.mjs
  npm run gen:kernel-api
else
  npm run prebuild
fi
(cd kernel && npm run build)
node tools/build-app-pack.mjs --bundle-id "$STAMP"
node tools/build-app-pack.mjs --check
node tools/build-edge-assets.mjs
# O-44：带上线上上一版 assets/，发版传播期间旧页面不白屏
node tools/carry-previous-edge-assets.mjs
node tools/prerender-snapshots.mjs dist-edge-assets

BASE_NODE_OPTS="${NODE_OPTIONS:-}"
CF_PATCH_FLAG=""
[ -f "$HOME/bin/cf-wrangler-net.mjs" ] && CF_PATCH_FLAG="--import=file://$HOME/bin/cf-wrangler-net.mjs"

echo "2/4 同步上传 R2 静默热更包 (askbible-media/v3/app-pack/) …"
NODE_OPTIONS="$CF_PATCH_FLAG --no-network-family-autoselection $BASE_NODE_OPTS" node tools/upload-app-pack-r2.mjs

echo "3/4 部署边缘薄 SEO 与纯静态托管 Worker (askbible-web -> askbible.me) …"
DEPLOYED=0
for pass in 1 2 3; do
  if [ "$pass" = "2" ]; then
    NET_FLAG="$CF_PATCH_FLAG --no-network-family-autoselection --dns-result-order=ipv4first"
  else
    NET_FLAG="$CF_PATCH_FLAG --no-network-family-autoselection"
  fi
  if (cd workers/askbible-edge && NODE_OPTIONS="$NET_FLAG $BASE_NODE_OPTS" WRANGLER_SEND_METRICS=false "$TMP/node_modules/.bin/wrangler" deploy); then
    DEPLOYED=1
    break
  fi
  if [ "$pass" -lt 3 ]; then
    echo "第 ${pass} 轮部署网络波动，切换双栈策略续传重试（$((pass + 1))/3）…"
    sleep $((pass * 2))
  fi
done
[ "$DEPLOYED" = "1" ] || exit 1

echo "4/4 发布完成，预期 /api/app-build id=${SHA}；继续核对正式站 https://askbible.me 实际页面。"
