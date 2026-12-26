#!/bin/bash
# Builds the app for both kinds of Mac and a zip of it.      bash pack-mac.sh <folder>
set -euo pipefail
cd "$(dirname "$0")"
out=$(mkdir -p "$1" && cd "$1" && pwd)
version=$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)
name=$(sed -n 's/.*"name":"\([^"]*\)".*/\1/p' ../shelf/app.json)
export MACOSX_DEPLOYMENT_TARGET=11.0

rustup target add aarch64-apple-darwin x86_64-apple-darwin
cargo build --release --locked --target aarch64-apple-darwin --target x86_64-apple-darwin

app="$out/$name.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
target=${CARGO_TARGET_DIR:-target}
lipo -create -output "$app/Contents/MacOS/$name" "$target/aarch64-apple-darwin/release/arcade-shelf" "$target/x86_64-apple-darwin/release/arcade-shelf"

icons=$(mktemp -d)/app.iconset
mkdir "$icons"
for size in 16 32 128 256 512; do
  sips -z $size $size ../icon/mac.png --out "$icons/icon_${size}x$size.png" > /dev/null
  sips -z $((size * 2)) $((size * 2)) ../icon/mac.png --out "$icons/icon_${size}x$size@2x.png" > /dev/null
done
iconutil -c icns -o "$app/Contents/Resources/app.icns" "$icons"

cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>$name</string>
  <key>CFBundleDisplayName</key><string>$name</string>
  <key>CFBundleIdentifier</key><string>com.thearcadeshelf.app</string>
  <key>CFBundleExecutable</key><string>$name</string>
  <key>CFBundleIconFile</key><string>app</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$version</string>
  <key>CFBundleVersion</key><string>$version</string>
  <key>LSMinimumSystemVersion</key><string>$MACOSX_DEPLOYMENT_TARGET</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.games</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsArbitraryLoadsInWebContent</key><true/></dict>
  <key>NSHumanReadableCopyright</key><string>© 2026 The Arcade Shelf</string>
</dict></plist>
PLIST
# Signed without an Apple developer account. Macs start it after "Open anyway" in the privacy settings.
codesign --force --sign - "$app"
(cd "$out" && ditto -c -k --keepParent "$name.app" "$name-mac.zip")
