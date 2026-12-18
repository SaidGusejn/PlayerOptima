package alpaca.docx.view;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** Мост страница ↔ приложение: window.Focus. */
final class FocusBridge {
    private final MainActivity a;

    FocusBridge(MainActivity a) { this.a = a; }

    @JavascriptInterface
    public String state() {
        try {
            JSONObject o = new JSONObject();
            o.put("on", Focus.on(a));
            o.put("remain", Focus.remain(a));
            o.put("total", Focus.total(a));
            o.put("overlay", Settings.canDrawOverlays(a));
            o.put("home", isHome());
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public String start(int minutes) {
        if (Focus.on(a)) return "busy";
        if (!Settings.canDrawOverlays(a)) return "overlay";
        final long ms = Math.max(5, Math.min(1440, minutes)) * 60000L;
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Focus.start(a, ms);
                a.startFocus(true);
                a.pushFocus();
            }
        });
        return "ok";
    }

    @JavascriptInterface
    public void overlaySettings() {
        if (Focus.on(a)) return;
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Focus.suppress();
                try {
                    a.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:" + a.getPackageName())));
                } catch (Exception ignored) { }
            }
        });
    }

    @JavascriptInterface
    public void homeSettings() {
        if (Focus.on(a)) return;
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Focus.suppress();
                try {
                    a.startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
                } catch (Exception ignored) { }
            }
        });
    }

    private boolean isHome() {
        try {
            Intent h = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            ResolveInfo ri = a.getPackageManager().resolveActivity(h, PackageManager.MATCH_DEFAULT_ONLY);
            return ri != null && ri.activityInfo != null
                    && a.getPackageName().equals(ri.activityInfo.packageName);
        } catch (Exception e) {
            return false;
        }
    }
}
