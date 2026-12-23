#!/bin/bash
# Runs on the Mac (in ios/ of VectorWings, MatGame beside it): generates the Xcode project and builds, tests or starts VectorWings in the simulator.
#   scripts/build.sh build         builds the app for the simulator
#   scripts/build.sh shell-test    the unit tests of MatGame's shell (../../MatGame/ios/MatGameShell) in the simulator
#   scripts/build.sh test          shell-test, then the UI tests of the app (a fresh install, an offline flight, the account page and a connection
#                                  that comes and goes, against a small MatGame in the test itself; MATGAME_ONLINE=1 also a guest on
#                                  games.matcloud.info, the server people play on, in a short Kernjagd – it makes a guest account there)
#   scripts/build.sh screenshots   the UI tests with their screenshots in build/screenshots (TEST_ONLY=<class>/<test> runs one)
#   scripts/build.sh run           builds, installs and starts the app in the simulator; the page's errors show in the output
#                                  (MATGAME_QUERY=preview=1&mission=0 opens a preview, MATGAME_RESET=1 starts like a fresh install)
#   scripts/build.sh archive       the app as it ships: an unsigned Release archive and a look at it (scripts/testflight.sh)
#   scripts/build.sh testflight    the same signed and uploaded to TestFlight
# SIM_UDID picks a simulator; else the newest iPhone Pro – shut down again when a test run booted it (SIM_KEEP=1 keeps it running).
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

app=VectorWings
bundle=info.schmoldt.vectorwings
shell=../../MatGame/ios/MatGameShell

command -v xcodegen >/dev/null || { echo "xcodegen is missing: brew install xcodegen (or its release in ~/bin)" >&2; exit 1; }
[ -f Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png ] || { echo "the icon is missing: branding/icon-bleed.svg drawn at 1024 px" >&2; exit 1; }
[ -f Web/vectorwings/index.html ] || { echo "the web files are missing in Web/vectorwings (scripts/mac.sh copies them)" >&2; exit 1; }
[ -f $shell/Package.swift ] || { echo "MatGame's shell is missing in $shell" >&2; exit 1; }
xcodegen generate --quiet

simulator() {
  if [ -n "${SIM_UDID:-}" ]; then echo "$SIM_UDID"; return; fi
  local list runtime devices line
  list=$(xcrun simctl list devices available)
  runtime=$(echo "$list" | grep -E '^-- iOS [0-9.]+ --$' | tail -1)
  devices=$(echo "$list" | awk -v rt="$runtime" '/^-- /{on=($0==rt); next} on && /^ +iPhone/')
  line=$(echo "$devices" | grep -E "iPhone [0-9]+ Pro \\(" | head -1)
  [ -n "$line" ] || line=$(echo "$devices" | head -1)
  echo "$line" | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/'
}

shut_down_after() {
  if [ -z "${SIM_KEEP:-}" ] && ! xcrun simctl list devices | grep -qF "($1) (Booted)"; then
    trap "xcrun simctl shutdown $1 2>/dev/null || true" EXIT
  fi
}

pretty() {
  if command -v xcbeautify >/dev/null; then xcbeautify --quiet; else grep -E 'error:|encountered an error|\.swift:[0-9]+:[0-9]+: warning: |\*\* .* \*\*|Test Case .* (passed|failed)|Executed [0-9]+ test|XCTAssert' || true; fi
}

xcode() {
  set -o pipefail
  xcodebuild -project $app.xcodeproj -derivedDataPath build/dd "$@" 2>&1 | tee build/xcodebuild.log | pretty
}

# A failed assertion reads the object files of the app for its stack. On the second disk (/Volumes/…) macOS asks on the screen whether the app may – over SSH
# nobody answers, and the test stands still instead of failing. Without debug symbols there is nothing to read; the line of the assertion is there all the same.
quiet_symbols=()
case "$PWD" in /Volumes/*) quiet_symbols=(GCC_GENERATE_DEBUGGING_SYMBOLS=NO) ;; esac

# The shell's tests have no app around them: the simulator's xctest opens their bundle itself, and on the second disk it may not ("Failed to create a bundle
# instance", without a single test case). There they build on the internal disk, which is small: the folder goes away again.
shell_test() {
  local dd=$PWD/build/dd-shell ok=0
  case "$PWD" in /Volumes/*) dd=$(mktemp -d /tmp/matgame-shell.XXXXXX) ;; esac
  (cd $shell && set -o pipefail && xcodebuild -scheme MatGameShell -destination "id=$1" -derivedDataPath "$dd" \
    -collect-test-diagnostics never ${quiet_symbols[@]+"${quiet_symbols[@]}"} test 2>&1 \
    | tee "$OLDPWD/build/shell-test.log" | pretty) || ok=$?
  case "$dd" in /tmp/*) rm -rf "$dd" ;; esac
  return $ok
}

ui_test() {
  local udid=$1 shots ok=0
  rm -rf build/screenshots build/ui.xcresult
  mkdir -p build/screenshots
  # the runner in the simulator writes the pictures: onto the second disk it may not (macOS asks, see above), so they take the way over /tmp
  shots=$(mktemp -d /tmp/vectorwings-shots.XXXXXX)
  export TEST_RUNNER_SCREENSHOT_DIR="$shots"
  for name in $(compgen -v | grep -E '^MATGAME_'); do export "TEST_RUNNER_$name=${!name}"; done
  xcode -scheme "$app" -destination "id=$udid" -resultBundlePath build/ui.xcresult ${TEST_ONLY:+-only-testing:${app}UITests/$TEST_ONLY} \
    -collect-test-diagnostics never ${quiet_symbols[@]+"${quiet_symbols[@]}"} test || ok=$?
  cp -R "$shots/." build/screenshots/ && rm -rf "$shots"
  ls build/screenshots
  return $ok
}

mkdir -p build
case "${1:-build}" in
  build)
    udid=$(simulator)
    if [ -n "$udid" ]; then dest="id=$udid"; else dest="generic/platform=iOS Simulator"; fi
    xcode -scheme "$app" -destination "$dest" build
    ;;
  shell-test)
    udid=$(simulator); shut_down_after "$udid"
    shell_test "$udid"
    ;;
  test)
    udid=$(simulator); shut_down_after "$udid"
    shell_test "$udid"
    ui_test "$udid"
    ;;
  screenshots)
    udid=$(simulator); shut_down_after "$udid"
    ui_test "$udid"
    ;;
  run)
    udid=$(simulator)
    xcode -scheme "$app" -destination "id=$udid" build
    xcrun simctl boot "$udid" 2>/dev/null || true
    xcrun simctl install "$udid" "build/dd/Build/Products/Debug-iphonesimulator/$app.app"
    for name in $(compgen -v | grep -E '^MATGAME_'); do export "SIMCTL_CHILD_$name=${!name}"; done
    echo "running on $udid (the output of the app follows; Ctrl+C ends it)"
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle"
    ;;
  archive|testflight)
    bash scripts/testflight.sh "$1"
    ;;
  *)
    echo "unknown: $1" >&2
    exit 2
    ;;
esac
