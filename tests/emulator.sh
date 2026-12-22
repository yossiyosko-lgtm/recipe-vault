#!/usr/bin/env bash
# מתקין את ה-APK על אמולטור במצב טיסה ומוודא שהמתכונים מוצגים
set -euo pipefail
PKG=com.recipevault.app
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/u.xml 2>/dev/null || true; }
wait_for() { for _ in $(seq 25); do if dump | grep "$1" >/dev/null; then echo "found: $1"; return 0; fi; sleep 2; done; echo "MISSING: $1"; adb exec-out screencap -p > shots/fail.png; adb logcat -d | grep -iE 'chromium|AndroidRuntime' | grep -v uiautomator | tail -40; focus; return 1; }
focus() { adb shell dumpsys window | grep mCurrentFocus | tr -d '\r' || true; }
# מסך הבית של האמולטור עלול לקפוץ קדימה כשהוא קורס; מתעדים ומחזירים את האפליקציה לפני הקשה
front() { local w; w=$(focus); case "$w" in *$PKG*) ;; *) echo "not in front: $w"; adb shell am start -W -n $PKG/.MainActivity >/dev/null; sleep 2;; esac; }
tap() { local b T="$1"; front; b=$(dump | tr '>' '\n' | grep -F "$1" | head -1 | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/'); set -- $b; echo "tap '$T' at $b"; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
mkdir -p shots
# חלונות 'לא מגיב' של אפליקציות מערכת חוסמים את הבדיקה; תקלות שלנו נבדקות מהלוג בסוף
adb shell settings put global hide_error_dialogs 1
# שדרוג אמיתי: גרסה קודמת, שינוי נתונים, ואז התקנת החדשה מעליה
adb install -r previous.apk
adb shell am start -W -n $PKG/.MainActivity
wait_for 'מרק גריסים'; tap 'text="מרק גריסים'
wait_for 'כמה סועדים'; tap 'הוסף לקניות'
wait_for 'ברשימת הקניות'; sleep 2
adb shell am force-stop $PKG
adb install -r recipe-vault.apk
adb shell cmd connectivity airplane-mode enable
sleep 3
echo "airplane: $(adb shell settings get global airplane_mode_on)"
if adb shell ping -c1 -W2 8.8.8.8 >/dev/null 2>&1; then echo 'device still online'; exit 1; fi
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
wait_for 'מרק גריסים'; sleep 3; adb exec-out screencap -p > shots/1-home.png
tap 'text="מרק גריסים'
wait_for 'כמה סועדים'; wait_for 'ברשימת הקניות'; echo 'data survived the upgrade'; adb exec-out screencap -p > shots/2-recipe.png
tap 'מתחילים לבשל'
wait_for 'שלב 1 מתוך'; adb exec-out screencap -p > shots/3-cook.png
tap 'חצי שעה'
sleep 4; adb exec-out screencap -p > shots/4-timer.png
adb shell dumpsys alarm | grep "$PKG" >/dev/null && echo 'alarm registered'
echo 'web console:'; adb logcat -d | grep -E 'chromium.*(CONSOLE|ERROR)' | tail -20 || true
if adb logcat -d | grep -E "ANR in $PKG|Process: $PKG"; then echo 'app crashed or hung'; exit 1; fi
echo 'offline smoke test passed'
