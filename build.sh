#!/bin/bash
# Build and sign the Lisan APK.
# Env: JAVA_HOME, ANDROID_SDK_ROOT, LISAN_KEYSTORE, LISAN_KEYPASS_FILE,
#      VERSION_CODE (default 30), VERSION_NAME (default 3.0)
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
export JAVA_HOME=${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}
export PATH="$JAVA_HOME/bin:$PATH"
SDK=${ANDROID_SDK_ROOT:-/opt/android-sdk}
BT="$SDK/build-tools/34.0.0"
AJ="$SDK/platforms/android-34/android.jar"
VERSION_CODE=${VERSION_CODE:-30}
VERSION_NAME=${VERSION_NAME:-3.0}
OUT=${OUT:-$HERE/mishmish-$VERSION_NAME.apk}

cd "$HERE/android"
rm -rf build && mkdir -p build/classes build/dex

echo "== compile resources"
"$BT/aapt2" compile --dir res -o build/res.zip

echo "== link"
"$BT/aapt2" link -o build/base.apk -I "$AJ" --manifest AndroidManifest.xml \
  -R build/res.zip -A assets --auto-add-overlay \
  --min-sdk-version 23 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME"

echo "== javac"
javac -source 8 -target 8 -classpath "$AJ" -d build/classes \
  java/com/instinct/mishmish/MainActivity.java 2>&1 | grep -v "bootstrap class path" || true

echo "== d8"
"$BT/d8" --lib "$AJ" --min-api 23 --output build/dex build/classes/com/instinct/mishmish/*.class

echo "== package"
(cd build/dex && zip -q ../base.apk classes.dex)

echo "== sign"
: "${LISAN_KEYSTORE:?set LISAN_KEYSTORE to the release keystore}"
: "${LISAN_KEYPASS_FILE:?set LISAN_KEYPASS_FILE to a file holding the keystore password}"
export LISAN_KS_PASS=$(cat "$LISAN_KEYPASS_FILE")
"$BT/apksigner" sign --ks "$LISAN_KEYSTORE" --ks-pass env:LISAN_KS_PASS \
  --key-pass env:LISAN_KS_PASS --out "$OUT" build/base.apk

echo "== verify"
"$BT/apksigner" verify --print-certs "$OUT" | head -4
"$BT/aapt2" dump badging "$OUT" | head -6
ls -la "$OUT"
