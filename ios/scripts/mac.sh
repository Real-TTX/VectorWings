#!/bin/bash
# From the PC (Git Bash): builds the game's web files (npm run build, the MatGame SDK from ../MatGame), copies ios/ of VectorWings, the web files
# (as Web/vectorwings) and MatGame's shell (../MatGame/ios/MatGameShell) to the Mac (MAC_HOST, default mac-mini; MAC_DIR, default
# /Volumes/Data/Development/VectorWings/ios on its big disk, the internal one is small) and runs scripts/build.sh there with the same arguments.
#   scripts/mac.sh build | test | run | screenshots | shell-test
#   scripts/mac.sh archive | testflight   VectorWings in Release: checked, or signed and uploaded to TestFlight (MatDoMobile docs/RELEASE.md)
#   scripts/mac.sh fetch-screenshots     copies build/screenshots of the Mac into build/screenshots here
# SKIP_WEB=1 keeps the web files on the Mac as they are (only Swift changed).
set -euo pipefail
cd "$(dirname "$0")/.."
host=${MAC_HOST:-mac-mini}
dir=${MAC_DIR:-/Volumes/Data/Development/VectorWings/ios}
shell_dir=$dir/../../MatGame/ios/MatGameShell

if [ "${1:-}" = "fetch-screenshots" ]; then
  mkdir -p build/screenshots
  ssh "$host" "cd $dir/build/screenshots && tar -cf - ." | tar -xf - -C build/screenshots 2>/dev/null
  ls build/screenshots
  exit 0
fi

[ -f ../../MatGame/ios/MatGameShell/Package.swift ] || { echo "no MatGame beside VectorWings (../MatGame/ios/MatGameShell)" >&2; exit 1; }

# the sources only (what the Mac builds is its own: build/, the .xcodeproj)
tar --exclude=./.git --exclude=./build --exclude=./Web --exclude='*.xcodeproj' --exclude=.DS_Store -czf - . \
  | ssh "$host" "mkdir -p $dir && cd $dir && rm -rf App Resources UITests scripts project.yml && tar -xzf -"
tar -C ../../MatGame/ios/MatGameShell --exclude=./.build --exclude=./.swiftpm -czf - . \
  | ssh "$host" "mkdir -p $shell_dir && cd $shell_dir && rm -rf Sources Tests Package.swift && tar -xzf -"

if [ -z "${SKIP_WEB:-}" ]; then
  (cd .. && npm run build --silent)
  tar -C ../src/VectorWings.Module/wwwroot -czf - . \
    | ssh "$host" "rm -rf $dir/Web && mkdir -p $dir/Web/vectorwings && tar -xzf - -C $dir/Web/vectorwings"
fi

env_vars=""
for name in $(compgen -v | grep -E '^(MATGAME_|SCREENSHOT_|SIM_UDID$|SIM_KEEP$|TEST_ONLY$|BUILD_NUMBER$)'); do
  if [ -n "${!name:-}" ]; then
    env_vars+="$name=$(printf '%q' "${!name}") "
  fi
done

ssh "$host" "cd $dir && $env_vars bash scripts/build.sh $*"
