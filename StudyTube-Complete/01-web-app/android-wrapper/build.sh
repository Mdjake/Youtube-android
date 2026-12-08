#!/usr/bin/env bash
# DevTube APK builder — Gradle ki zarurat nahi.
# Zaroorat: JDK 17 + Android SDK (build-tools 34, platform android-34).
#
#   ANDROID_HOME=/path/to/sdk ./build.sh
#
# Output: build/DevTube.apk
set -euo pipefail

cd "$(dirname "$0")"

: "${ANDROID_HOME:?ANDROID_HOME set karo (Android SDK ka path)}"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* 2>/dev/null | sort -V | tail -1)"
AJ="$ANDROID_HOME/platforms/android-34/android.jar"
[ -f "$AJ" ] || { echo "android-34 platform nahi mila: $AJ"; exit 1; }

echo "build-tools : $BT"
echo "android.jar : $AJ"

# 1. web assets (pehle se dist/ se copy kiye hue hain assets/www mein)
[ -f assets/www/index.html ] || { echo "assets/www khaali hai — frontend build copy karo"; exit 1; }

rm -rf build
mkdir -p build/gen build/classes build/dex

# 2. resources
"$BT/aapt2" compile --dir res -o build/res.zip

# 3. base apk (manifest + res + assets)
"$BT/aapt2" link \
  -o build/base.apk \
  -I "$AJ" \
  --manifest AndroidManifest.xml \
  -R build/res.zip \
  -A assets \
  --java build/gen \
  --min-sdk-version 21 \
  --target-sdk-version 34 \
  --auto-add-overlay

# 4. java -> class -> dex
javac -nowarn -source 8 -target 8 -bootclasspath "$AJ" -d build/classes \
  $(find src build/gen -name "*.java") 2>/dev/null

java -Xmx512m -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 \
  --lib "$AJ" --min-api 21 --release --output build/dex \
  $(find build/classes -name "*.class")

# 5. dex ko apk mein daalo
python3 - <<'PY'
import shutil, zipfile
shutil.copy("build/base.apk", "build/unsigned.apk")
with zipfile.ZipFile("build/unsigned.apk", "a", zipfile.ZIP_DEFLATED) as z:
    z.write("build/dex/classes.dex", "classes.dex")
PY

# 6. align
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

# 7. sign (keystore na ho to ek bana lo)
if [ ! -f devtube.keystore ]; then
  echo "keystore nahi mila — naya bana raha hoon (devtube.keystore)"
  keytool -genkeypair -v -keystore devtube.keystore -alias devtube \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass devtube123 -keypass devtube123 \
    -dname "CN=DevTube, OU=Developer Saif, O=DevTube, L=India, C=IN"
fi

java -Xmx256m -cp "$BT/lib/apksigner.jar" com.android.apksigner.ApkSignerTool sign \
  --ks devtube.keystore --ks-pass pass:devtube123 --key-pass pass:devtube123 \
  --ks-key-alias devtube --v1-signing-enabled true --v2-signing-enabled true \
  --out build/DevTube.apk build/aligned.apk

echo
echo "ho gaya -> build/DevTube.apk"
ls -lh build/DevTube.apk
