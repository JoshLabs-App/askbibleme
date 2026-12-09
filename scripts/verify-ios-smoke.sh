#!/usr/bin/env bash
# 第 4 层防线：iOS 模拟器自动构建 + 装包 + 启动存活 + 日志告警 + 截屏烟雾验收
# 用法：bash scripts/verify-ios-smoke.sh [--udid <UUID>] [--skip-build] [--keep-build]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IOS_PROJ="$ROOT/apps/askbible-ios/AskBible.xcodeproj"
BUNDLE_ID="me.askbible"
SCHEME="AskBible"
SIM_UDID="${IOS_TEST_SIMULATOR:-}"
SKIP_BUILD=0
KEEP_BUILD=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --udid) SIM_UDID="$2"; shift 2 ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --keep-build) KEEP_BUILD=1; shift ;;
    *) echo "未知参数: $1" >&2; exit 2 ;;
  esac
done

if [ -z "$SIM_UDID" ]; then
  SIM_UDID="$(xcrun simctl list devices available | awk -F '[()]' '/\(Booted\)/ {print $2; exit}')"
fi
if [ -z "$SIM_UDID" ]; then
  SIM_UDID="$(xcrun simctl list devices available | awk -F '[()]' '/iPhone/ {print $2; exit}')"
fi
if [ -z "$SIM_UDID" ]; then
  echo "❌ 找不到可用的 iOS 模拟器" >&2
  exit 1
fi

OUT_DIR="/tmp/askbible-ios-smoke"
DD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/askbible-ios-smoke-dd.XXXXXX")"
mkdir -p "$OUT_DIR"

cleanup() {
  if [ "$KEEP_BUILD" = "0" ]; then
    rm -rf "$DD_DIR"
  else
    echo "保留构建产物: $DD_DIR"
  fi
}
trap cleanup EXIT

# 确保模拟器已启动
SIM_STATE="$(xcrun simctl list devices available | grep "$SIM_UDID" || true)"
if ! echo "$SIM_STATE" | grep -q "(Booted)"; then
  echo "正在启动模拟器 $SIM_UDID …"
  xcrun simctl boot "$SIM_UDID"
  xcrun simctl bootstatus "$SIM_UDID" -b
fi

if [ "$SKIP_BUILD" = "0" ]; then
  echo "1/4 构建 iOS Debug 模拟器包 ($SIM_UDID) …"
  xcodebuild \
    -project "$IOS_PROJ" \
    -scheme "$SCHEME" \
    -configuration Debug \
    -destination "platform=iOS Simulator,id=$SIM_UDID" \
    -derivedDataPath "$DD_DIR" \
    CODE_SIGNING_ALLOWED=NO \
    COMPILER_INDEX_STORE_ENABLE=NO \
    build > "$OUT_DIR/xcodebuild.log" 2>&1 || {
      tail -n 60 "$OUT_DIR/xcodebuild.log" >&2
      echo "❌ iOS 模拟器编译失败（完整日志: $OUT_DIR/xcodebuild.log）" >&2
      exit 1
    }
  APP_PATH="$DD_DIR/Build/Products/Debug-iphonesimulator/AskBible.app"
  if [ ! -d "$APP_PATH" ]; then
    echo "❌ 未找到编译产物: $APP_PATH" >&2
    exit 1
  fi
  echo "2/4 安装到模拟器 ($BUNDLE_ID) …"
  xcrun simctl install "$SIM_UDID" "$APP_PATH"
fi

echo "3/4 重启应用并等待首屏渲染 (6s) …"
xcrun simctl terminate "$SIM_UDID" "$BUNDLE_ID" >/dev/null 2>&1 || true
LAUNCH_OUT="$(xcrun simctl launch "$SIM_UDID" "$BUNDLE_ID")"
echo "  $LAUNCH_OUT"
PID="$(echo "$LAUNCH_OUT" | awk -F ': ' '{print $2}' | tr -d '[:space:]')"
sleep 6

# 验证进程存活（避免 pipefail 下 grep -q 提前断管触发 SIGPIPE）
LAUNCHCTL_LIST="$(xcrun simctl spawn "$SIM_UDID" launchctl list 2>/dev/null || true)"
if ! printf '%s\n' "$LAUNCHCTL_LIST" | grep -Fq "$BUNDLE_ID"; then
  echo "❌ 应用启动后异常退出（未在模拟器进程列表中找到 $BUNDLE_ID）" >&2
  exit 1
fi

# 截屏并核验图片有效且非纯单色白屏
SHOT="$OUT_DIR/launch.png"
xcrun simctl io "$SIM_UDID" screenshot "$SHOT" >/dev/null
SHOT_SIZE="$(wc -c < "$SHOT" | tr -d '[:space:]')"
if [ "${SHOT_SIZE:-0}" -lt 8000 ]; then
  echo "❌ 截屏文件过小 (${SHOT_SIZE} bytes)，疑为空白屏: $SHOT" >&2
  exit 1
fi

echo "4/4 检查近 30 秒模拟器日志与看门狗状态 …"
LOG_FILE="$OUT_DIR/sim-last-30s.log"
xcrun simctl spawn "$SIM_UDID" log show --last 30s --style compact --predicate 'process == "AskBible" OR subsystem == "me.askbible"' > "$LOG_FILE" 2>/dev/null || true

if grep -Eqi "ChunkLoadError|rolled_back:|boot_watchdog_timeout|webkit_crash_loop|fatal error:" "$LOG_FILE"; then
  grep -Ei "ChunkLoadError|rolled_back:|boot_watchdog_timeout|webkit_crash_loop|fatal error:" "$LOG_FILE" >&2
  echo "❌ 模拟器运行日志命中严重异常（详见 $LOG_FILE）" >&2
  exit 1
fi

echo "✅ iOS 模拟器烟雾验收通过 (PID=${PID:-?}, 截屏 ${SHOT_SIZE}B -> $SHOT)"
