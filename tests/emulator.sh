#!/usr/bin/env bash
# מתקין את ה-APK על אמולטור במצב טיסה ומוודא שהמתכונים מוצגים
set -euo pipefail
PKG=com.recipevault.app
adb install -r recipe-vault.apk
adb shell cmd connectivity airplane-mode enable
sleep 3
echo "airplane: $(adb shell settings get global airplane_mode_on)"
if adb shell ping -c1 -W2 8.8.8.8 >/dev/null 2>&1; then echo 'device still online'; exit 1; fi
# חלונות 'לא מגיב' של אפליקציות מערכת חוסמים את הבדיקה; תקלות שלנו נבדקות מהלוג בסוף
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/u.xml 2>/dev/null || true; }
wait_for() { for _ in $(seq 25); do if dump | grep -q "$1"; then echo "found: $1"; return 0; fi; sleep 2; done; echo "MISSING: $1"; adb exec-out screencap -p > shots/fail.png; adb logcat -d | grep -iE 'chromium|AndroidRuntime' | tail -40; return 1; }
tap() { local b; b=$(dump | tr '>' '\n' | grep -F "$1" | head -1 | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/'); set -- $b; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
mkdir -p shots
wait_for 'מרק גריסים'; adb exec-out screencap -p > shots/1-home.png
tap 'text="מרק גריסים'
wait_for 'גריסי פנינה'; adb exec-out screencap -p > shots/2-recipe.png
tap 'מתחילים לבשל'
wait_for 'שלב 1 מתוך'; adb exec-out screencap -p > shots/3-cook.png
tap 'חצי שעה'
sleep 4; adb exec-out screencap -p > shots/4-timer.png
adb shell dumpsys alarm | grep -q "$PKG" && echo 'alarm registered'
if adb logcat -d | grep -E "ANR in $PKG|Process: $PKG"; then echo 'app crashed or hung'; exit 1; fi
echo 'offline smoke test passed'
