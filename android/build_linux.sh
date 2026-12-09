#!/usr/bin/env bash
# Quiddre Game —— Linux 下打包（不依赖 gradle，aapt2 + javac + d8 + apksigner）
# 用法：ANDROID_HOME=~/android-sdk ./build_linux.sh
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
: "${ANDROID_HOME:?请先设置 ANDROID_HOME}"
BT="$ANDROID_HOME/build-tools/34.0.0"
JAR="$ANDROID_HOME/platforms/android-34/android.jar"
OUT="$HERE/build_lin"

KS="${QUIDDRE_KEYSTORE:-$HOME/.quiddre/quiddre.jks}"
KSPASS="${QUIDDRE_KEYPASS:-quiddre2026}"
ALIAS="${QUIDDRE_KEYALIAS:-quiddre}"

rm -rf "$OUT"; mkdir -p "$OUT/flat" "$OUT/gen" "$OUT/classes" "$OUT/dex"

"$BT/aapt2" compile --dir "$HERE/app/src/main/res" -o "$OUT/flat/"

# AGP 用 namespace 声明包名，命令行链接需要在清单里补 package 与版本号
python3 - "$HERE/app/src/main/AndroidManifest.xml" "$OUT/AndroidManifest.xml" <<'PY'
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
s = s.replace(
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android" '
    'package="app.quiddre.game" android:versionCode="1" android:versionName="1.0.0">')
open(dst, 'w', encoding='utf-8').write(s)
PY

"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" \
  --manifest "$OUT/AndroidManifest.xml" -A "$HERE/../src" \
  --java "$OUT/gen" --min-sdk-version 24 --target-sdk-version 34 \
  "$OUT"/flat/*.flat

find "$OUT/gen" -name "*.java" > "$OUT/srcs.txt"
find "$HERE/app/src/main/java" -name "*.java" >> "$OUT/srcs.txt"
javac -nowarn -encoding UTF-8 -source 17 -target 17 -classpath "$JAR" -d "$OUT/classes" @"$OUT/srcs.txt"

"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT/dex" $(find "$OUT/classes" -name "*.class")

cp "$OUT/base.apk" "$OUT/unsigned.apk"
( cd "$OUT/dex" && zip -q ../unsigned.apk classes.dex )
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias "$ALIAS" \
  --ks-pass "pass:$KSPASS" --key-pass "pass:$KSPASS" \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out "$OUT/QuiddreGame-1.0.0.apk" "$OUT/aligned.apk"

"$BT/aapt2" dump badging "$OUT/QuiddreGame-1.0.0.apk" | head -5
echo "产物：$OUT/QuiddreGame-1.0.0.apk"