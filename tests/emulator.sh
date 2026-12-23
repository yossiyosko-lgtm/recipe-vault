#!/usr/bin/env bash
# משדרג מהגרסה הקודמת על אמולטור, עובר למצב טיסה, ומוודא שהאפליקציה והנתונים עובדים
set -euo pipefail
PKG=com.recipevault.app
mkdir -p shots
start() { adb shell am start -W -n $PKG/.MainActivity >/dev/null; }
focus() { adb shell dumpsys window | grep mCurrentFocus | tr -d '\r' || true; }
# מסך הבית של האמולטור עלול לקפוץ קדימה כשהוא קורס; מתעדים ומחזירים את האפליקציה
front() { local w; w=$(focus); case "$w" in *$PKG*) ;; *) echo "not in front: $w"; start; sleep 2;; esac; }
# מוחקים את הקובץ הקודם, אחרת dump שנכשל מחזיר מסך ישן
dump() { adb shell 'rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml >/dev/null 2>&1; cat /sdcard/u.xml 2>/dev/null' || true; }
fail() { echo "MISSING: $1"; adb exec-out screencap -p > shots/fail.png; focus; adb logcat -d | grep -E 'chromium|ANR in|FATAL' | tail -30 || true; exit 1; }
wait_for() { for _ in $(seq 20); do front; if dump | grep -F "$1" >/dev/null; then echo "found: $1"; return 0; fi; sleep 1; done; fail "$1"; }
tap() {
  local b
  for _ in $(seq 10); do
    front
    b=$(dump | tr '>' '\n' | grep -F "$1" | head -1 | sed -nE 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p' || true)
    if [ -n "$b" ]; then
      echo "tap '$1' at $b"; set -- $b; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); return 0
    fi
    sleep 1
  done
  fail "$1"
}
shot() { front; adb exec-out screencap -p > "shots/$1.png"; }

# חלונות 'לא מגיב' של אפליקציות מערכת חוסמים את הבדיקה; תקלות שלנו נבדקות מהלוג בסוף
adb shell settings put global hide_error_dialogs 1
adb install -r previous.apk; start
wait_for 'מרק גריסים'; tap 'text="מרק גריסים'
wait_for 'כמה סועדים'; tap 'הוסף לקניות'
wait_for 'ברשימת הקניות'; sleep 2
adb shell am force-stop $PKG

adb install -r recipe-vault.apk
adb shell cmd connectivity airplane-mode enable; sleep 3
echo "airplane: $(adb shell settings get global airplane_mode_on)"
if adb shell ping -c1 -W2 8.8.8.8 >/dev/null 2>&1; then echo 'device still online'; exit 1; fi
adb logcat -c; start
wait_for 'מה מבשלים היום'; sleep 2; shot 1-home
tap 'text="מרק גריסים'
wait_for 'כמה סועדים'; wait_for 'ברשימת הקניות'; echo 'data survived the upgrade'; shot 2-recipe
tap 'מתחילים לבשל'
wait_for 'שלב 1 מתוך'; shot 3-cook
tap 'הקטנה'
wait_for 'מה מבשלים היום'; wait_for 'חזרה לבישול'; shot 5-parallel
tap 'חזרה לבישול'
wait_for 'כל השלבים'
tap 'חצי שעה'; sleep 4; adb exec-out screencap -p > shots/4-timer.png
adb shell dumpsys alarm | grep "$PKG" >/dev/null || fail 'timer alarm'
echo 'alarm registered'
echo 'web console:'; adb logcat -d | grep -E 'chromium.*CONSOLE' | tail -20 || true
if adb logcat -d | grep -E "ANR in $PKG|Process: $PKG"; then echo 'app crashed or hung'; exit 1; fi
echo 'offline smoke test passed'
