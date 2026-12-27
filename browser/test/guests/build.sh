#!/bin/bash
# Two small apps for the tests of "Other apps": a movie player and a game, whose buttons try to lead somewhere else.
#   bash browser/test/guests/build.sh <folder>        writes film.apk and game.apk there. It needs Java and the Android SDK (ANDROID_HOME).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$1"; out="$(cd "$1" && pwd)"; work="$(mktemp -d)"
tools="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)"; android="$(find "$ANDROID_HOME/platforms" -name android.jar | sort -V | tail -1)"
mkdir "$work/classes"; javac -nowarn --release 11 -classpath "$android" -d "$work/classes" "$here/Room.java" 2>&1 | grep -v "deprecat" || true
"$tools/d8" --release --min-api 24 --lib "$android" --output "$work" $(find "$work/classes" -name '*.class')
keytool -genkeypair -keystore "$work/key" -storepass android -alias test -dname CN=test -keyalg RSA -validity 9999 2> /dev/null
make() {     # name, label, kind, how its first screen starts, colour, drawing
  local at="$work/$1"; mkdir -p "$at/res/drawable"
  sed "s/test\.guest\.APP/test.guest.$1/; s/LABEL/$2/; s/KIND/$3/; s/MODE/$4/" "$here/AndroidManifest.xml" > "$at/AndroidManifest.xml"
  sed "s/COLOUR/$5/; s/SHAPE/$6/" "$here/icon.xml" > "$at/res/drawable/icon.xml"
  "$tools/aapt2" compile --dir "$at/res" -o "$at/res.zip"
  "$tools/aapt2" link -I "$android" --manifest "$at/AndroidManifest.xml" --min-sdk-version 24 --target-sdk-version 36 -o "$at/raw.apk" "$at/res.zip"
  (cd "$work" && zip -q -j "$at/raw.apk" classes.dex)
  "$tools/zipalign" -f 4 "$at/raw.apk" "$out/$1.apk"
  "$tools/apksigner" sign --ks "$work/key" --ks-pass pass:android --v4-signing-enabled false "$out/$1.apk"
}
make film "Movie Box" video singleTask "#c2185b" "M18,13L36,24L18,35Z"
make game "Block Town" game standard "#1976d2" "M12,26H22V36H12ZM26,26H36V36H26ZM19,12H29V22H19Z"
ls -l "$out"
