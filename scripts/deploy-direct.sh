#!/usr/bin/env bash
# 本机构建唯一纯静态内核（kernel/）与边缘薄 SEO Worker（workers/askbible-edge），直发正式站 askbible-web（askbible.me）。
# 禁止云端自动构建；同步上传 R2 v4/app-pack/ 供新版 iOS/Android 不死壳静默无感热更（v3/app-pack/ 已为旧壳永久冻结）。
set -euo pipefail
ROOT="${ASKBIBLE_DEPLOY_ROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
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
# 本机这份发布脚本可能落后：一律改用本次发布提交里的那一版重新执行，保证门禁与发布流程跟代码同版
if [ -z "${ASKBIBLE_DEPLOY_REEXEC:-}" ] && ! git show "$SHA:scripts/deploy-direct.sh" | cmp -s - "$0"; then
  SELF="$(mktemp "${TMPDIR:-/tmp}/askbible-deploy-direct.XXXXXX")"
  git show "$SHA:scripts/deploy-direct.sh" > "$SELF"
  echo "本机发布脚本与 $REF@${SHA:0:7} 不同，改用发布提交里的版本执行。"
  ASKBIBLE_DEPLOY_REEXEC=1 ASKBIBLE_DEPLOY_ROOT="$ROOT" exec bash "$SELF" "$@"
fi
# 门禁：速度 / 体积 / 版面标准（docs/perf/budgets.json）不许未经 JOSHUA 同意放宽
git show "$SHA:docs/perf/budgets.json" > /dev/null 2>&1 && node scripts/release-gate.mjs --repo "$ROOT" --only ratchet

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

# 门禁：多端一致 + 查重 + U-9 视口 + T-9 场景动效（在本次发布的同一份代码上查，先于构建，快速失败）
node scripts/release-gate.mjs --repo "$TMP" --only parity,dupes,viewport,motion
# 门禁：老用户升级（D-377，同听到 D-317）——老用户的 Service Worker 不许把配置 / 数据卡在旧版本
npm run -s check:upgrade

export NEXT_PUBLIC_APP_BUILD_ID="$SHA"
export NODE_ENV=production
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-652050e08d4a384c7cbe975ea02fb52c}"
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] && [ -f "$HOME/.config/cloudflare/token" ]; then
  CLOUDFLARE_API_TOKEN="$(tr -d '[:space:]' < "$HOME/.config/cloudflare/token")"
  export CLOUDFLARE_API_TOKEN
fi

echo "1/4 本机构建静态数据与唯一静态内核 $REF @ $SHA …"
STAMP="$(date -u +%Y%m%d)-${SHA:0:7}"
export ASKBIBLE_BUNDLE_ID="$STAMP"
# 第几次发布：线上上一次的 releaseNo + 1，从 1108 起（界面显示 V1108；JOSHUA 2026-12-10「就从1108开始」）
PREV_RELEASE_NO="$(curl -fsS --max-time 15 https://askbible.me/pack-manifest.json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const n=Number(JSON.parse(s).releaseNo);process.stdout.write(String(Number.isFinite(n)&&n>0?n:0))}catch{process.stdout.write("0")}})' || echo 0)"
if [ "${PREV_RELEASE_NO:-0}" -ge 1108 ] 2>/dev/null; then ASKBIBLE_RELEASE_NO=$((PREV_RELEASE_NO + 1)); else ASKBIBLE_RELEASE_NO=1108; fi
export ASKBIBLE_RELEASE_NO
echo "本次发布编号 V$ASKBIBLE_RELEASE_NO"
# D-364：热更清单 builtAt 用本次提交时间（临时目录是 git archive 导出的，没有 .git，只能这里传进去）
export ASKBIBLE_PACK_BUILT_AT="$(git -C "$ROOT" log -1 --format=%cI "$SHA")"
[ -n "$ASKBIBLE_PACK_BUILT_AT" ] || { echo "取不到提交时间（$SHA），停止发布" >&2; exit 1; }
# 听到讲道每次发布都按线上已发布的听到目录现取（D-380）：不再依赖有人先在 Mac 上手动重建并提交索引；
# 取不到或比已提交的少了讲道章节就保留已提交的索引，不让上游出错把讲道冲掉。
node scripts/gen-companion-index.mjs --remote --keep-on-fail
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
  # 伴读分片（查到 / 听到讲道）每次按已提交的 data/companion/companion-index.json 现拆，不拷本机旧目录：本机没有或过期时线上会缺卷（D-379）
  node scripts/gen-companion-index.mjs --emit-public
  [ -d "$ROOT/public/v2" ] && cp -cR "$ROOT/public/v2" public/v2
  node scripts/sync-web-static-read-content.mjs
  node scripts/write-app-build-meta.mjs
  npm run gen:kernel-api
else
  npm run prebuild
fi
# 发布前数据一致性（D-380）：1189 章齐全、新约每章有讲道、音频都是 https、66 卷分片与索引逐章一致
node scripts/check-companion-data.mjs --require-shards
(cd kernel && npm run build)
node tools/build-app-pack.mjs --bundle-id "$STAMP"
node tools/build-app-pack.mjs --check
if ! grep -Fq "$STAMP" kernel/dist-pack/assets/index-*.js; then
  echo "❌ 产物强校验失败：kernel/dist-pack/assets/index-*.js 未包含预期 bundleId ($STAMP)" >&2
  exit 1
fi
node tools/build-edge-assets.mjs
# O-44：带上线上上一版 assets/，发版传播期间旧页面不白屏
node tools/carry-previous-edge-assets.mjs
node tools/prerender-snapshots.mjs dist-edge-assets

# 发布前硬门禁（docs/perf/README.md「发布前门禁」）：在本机起一份和线上同一套 Worker + 产物，
# 按中档安卓 4G 测首屏体积、390/1280 版面溢出、体感速度；任一不过就停在这里，不上传。
GATE_PORT="$(node -e "const n=require('net');const s=n.createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close();});" 2>/dev/null || echo 8799)"
node "$ROOT/scripts/free-port.mjs" "$GATE_PORT" > /dev/null 2>&1 || true
WRANGLER_SEND_METRICS=false "$TMP/node_modules/.bin/wrangler" dev -c workers/askbible-edge/wrangler.toml --local --ip 127.0.0.1 --port "$GATE_PORT" < /dev/null > "$TMP/gate-wrangler.log" 2>&1 &
GATE_PID=$!
for _ in $(seq 1 90); do curl -fsS -o /dev/null "http://127.0.0.1:$GATE_PORT/" 2>/dev/null && break; sleep 1; done
set +e
node scripts/release-gate.mjs --base "http://127.0.0.1:$GATE_PORT" --only weight,overflow,reading,speed
GATE_STATUS=$?
set -e
kill "$GATE_PID" 2>/dev/null || true
node "$ROOT/scripts/free-port.mjs" "$GATE_PORT" > /dev/null 2>&1 || true
if [ "$GATE_STATUS" != "0" ]; then
  echo '发布前门禁未通过：已停止，未上传任何东西。按上面的提示修，或请 JOSHUA 同意放宽。' >&2
  exit 1
fi

BASE_NODE_OPTS="${NODE_OPTIONS:-}"
CF_PATCH_FLAG=""
[ -f "$HOME/bin/cf-wrangler-net.mjs" ] && CF_PATCH_FLAG="--import=file://$HOME/bin/cf-wrangler-net.mjs"

PACK_CHANNEL="${ASKBIBLE_PACK_CHANNEL:-stable}"
echo "2/4 同步上传 R2 静默热更包 (askbible-media/v4/app-pack/ · channel=${PACK_CHANNEL} · v3 已冻结) …"
NODE_OPTIONS="$CF_PATCH_FLAG --no-network-family-autoselection $BASE_NODE_OPTS" node tools/upload-app-pack-r2.mjs --track v4 --channel "$PACK_CHANNEL"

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

# 发布后门禁（D-377，同听到 D-315/D-318）：用安卓真实请求头逐文件核对线上热更包（Cloudflare 改写 HTML 会让安卓整包拒收）
if [ "$PACK_CHANNEL" = stable ]; then
  EXPECT_BUNDLE_ID="$STAMP" npm run -s check:pack
fi

# 发布后核对（D-380）：线上 66 卷伴读分片与本次索引一致，原生壳跨域取数（含 304 回源）都带跨域头
node scripts/check-companion-data.mjs --live https://askbible.me --rev "$SHA"

# D-308 安卓安装包随发布自动上线：build.gradle 的 versionName 比线上 version.json 新时，
# 用本次发布的同一份代码打包上传（deploy_android.py），版本没变就跳过（网页改动靠应用内后台更新，不用重出安装包）。
AND_DIR="apps/askbible-android"
LOCAL_VER="$(sed -n 's/.*versionName = "\(.*\)".*/\1/p' "$AND_DIR/app/build.gradle.kts" | head -1)"
ONLINE_VER="$(curl -fsS --max-time 15 https://media.askbible.me/version.json | sed -n 's/.*"version": *"\([^"]*\)".*/\1/p')"
if [ -n "$LOCAL_VER" ] && [ "$LOCAL_VER" != "$ONLINE_VER" ]; then
  echo "安卓 $LOCAL_VER 比线上 ${ONLINE_VER:-未知} 新：自动打包上传安装包…"
  # 不进 git 的背景视频、音乐和签名配置从主目录带过来，否则安装包会缺内容或签不上
  for rel in app/src/main/assets/nature app/src/main/assets/music local.properties; do
    [ -e "$ROOT/$AND_DIR/$rel" ] && cp -cRP "$ROOT/$AND_DIR/$rel" "$AND_DIR/$(dirname "$rel")/" 2>/dev/null || cp -RP "$ROOT/$AND_DIR/$rel" "$AND_DIR/$(dirname "$rel")/" 2>/dev/null || true
  done
  # 1.0.103 曾因发布目录没有 assets/nature 打出缺背景视频的包：缺了直接停
  [ -n "$(ls -A "$AND_DIR/app/src/main/assets/nature" 2>/dev/null)" ] || { echo "缺 assets/nature 背景视频（不进 git，需在 $ROOT/$AND_DIR 下备好），停止出安卓包" >&2; exit 1; }
  python3 "$HOME/bin/deploy_android.py" --config "$TMP/.android-deploy.json"
else
  echo "安卓版本 ${LOCAL_VER:-?} 与线上相同，不重出安装包。"
fi

echo "4/4 发布完成，预期 /api/app-build id=${SHA}；继续核对正式站 https://askbible.me 实际页面。"
