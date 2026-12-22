package com.recipevault.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class MainActivity extends Activity {
    // מקור https פנימי: הקבצים מוגשים מתוך ה-APK והבקשה לעולם לא יוצאת לרשת
    private static final String HOST = "vault.androidplatform.net", HOME = "https://" + HOST + "/index.html";
    private static final int PICK = 1, SAVE = 2;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pending;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        TimerReceiver.createChannel(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.green));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        root.addView(web);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, in) -> {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                String[] t = p.getAcceptTypes();
                boolean image = t.length > 0 && t[0].startsWith("image");
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*"), PICK);
                } catch (ActivityNotFoundException e) { picker = null; return false; }
                return true;
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override public void onBackPressed() { back(); }
    private void back() { web.evaluateJavascript("window.vaultBack ? vaultBack() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == PICK && picker != null) { picker.onReceiveValue(u == null ? null : new Uri[]{u}); picker = null; }
        if (req == SAVE && pending != null) {
            if (u != null) try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                o.write(pending.getBytes(StandardCharsets.UTF_8));
                web.evaluateJavascript("vaultToast('הגיבוי נשמר')", null);
            } catch (Exception e) { web.evaluateJavascript("vaultToast('שמירת הגיבוי נכשלה')", null); }
            pending = null;
        }
    }

    private class Client extends WebViewClient {
        private final Map<String, String> mime = new HashMap<>();
        Client() {
            String[] t = {"html", "text/html", "css", "text/css", "js", "text/javascript", "json", "application/json", "png", "image/png", "webmanifest", "application/manifest+json", "woff2", "font/woff2"};
            for (int i = 0; i < t.length; i += 2) mime.put(t[i], t[i + 1]);
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null ? "" : u.getPath().substring(1), ext = p.substring(p.lastIndexOf('.') + 1);
            try {
                return new WebResourceResponse(mime.getOrDefault(ext, "application/octet-stream"), "png".equals(ext) || "woff2".equals(ext) ? null : "utf-8", getAssets().open(p.isEmpty() ? "index.html" : p));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
            }
        }

        // הגשר המקומי חשוף רק לקבצים שלנו: כל קישור חיצוני נפתח בדפדפן
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException ignored) { }
            return true;
        }
    }

    private class Bridge {
        @JavascriptInterface public int version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; }
            catch (PackageManager.NameNotFoundException e) { return 0; }
        }

        @JavascriptInterface public void share(String title, String text) {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), title));
        }

        @JavascriptInterface public void keepAwake(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }

        @JavascriptInterface public void saveFile(String name, String text) {
            runOnUiThread(() -> {
                pending = text;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { pending = null; web.evaluateJavascript("vaultToast('אין במכשיר אפליקציה לשמירת קבצים')", null); }
            });
        }

        private PendingIntent alarm(int id, String label) {
            return PendingIntent.getBroadcast(MainActivity.this, id, new Intent(MainActivity.this, TimerReceiver.class).putExtra("id", id).putExtra("label", label), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        }

        @JavascriptInterface public void timer(int id, String end, String label) {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 0));
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            long at = Long.parseLong(end);
            try { am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, TimerReceiver.open(MainActivity.this)), alarm(id, label)); }
            catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm(id, label)); }
        }

        @JavascriptInterface public void cancelTimer(int id) {
            ((AlarmManager) getSystemService(ALARM_SERVICE)).cancel(alarm(id, ""));
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(id);
        }
    }
}
