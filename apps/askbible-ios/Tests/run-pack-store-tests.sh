#!/usr/bin/env bash
set -euo pipefail

IOS_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TEST_BUILD="$(mktemp -d "${TMPDIR:-/tmp}/askbible-pack-store.XXXXXX")"

cleanup() {
  rm -rf "$TEST_BUILD"
}
trap cleanup EXIT

SIM_UDID="${IOS_TEST_SIMULATOR:-}"
if [ -z "$SIM_UDID" ]; then
  SIM_UDID="$(xcrun simctl list devices available | awk -F '[()]' '/\(Booted\)/ {print $2; exit}')"
fi
if [ -z "$SIM_UDID" ]; then
  SIM_UDID="$(xcrun simctl list devices available | awk -F '[()]' '/iPhone/ {print $2; exit}')"
fi
if [ -z "$SIM_UDID" ]; then
  echo "❌ 找不到可用的 iOS 模拟器，请设置 IOS_TEST_SIMULATOR=<UUID>" >&2
  exit 1
fi

sed -e "s|path: ../AskBible|path: $IOS_ROOT/AskBible|" \
    -e "s|path: AppPackStoreTests.swift|path: $IOS_ROOT/Tests/AppPackStoreTests.swift|" \
    "$IOS_ROOT/Tests/pack-store-project.yml" > "$TEST_BUILD/project.yml"

xcodegen generate --spec "$TEST_BUILD/project.yml" --project "$TEST_BUILD" >/dev/null
xcodebuild -project "$TEST_BUILD/AskBibleAppPackStore.xcodeproj" \
  -scheme AppPackStoreTests \
  -destination "platform=iOS Simulator,id=$SIM_UDID" \
  -derivedDataPath "$TEST_BUILD/DerivedData" \
  -resultBundlePath "$TEST_BUILD/results-$(date +%s).xcresult" \
  CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO \
  test "$@"
