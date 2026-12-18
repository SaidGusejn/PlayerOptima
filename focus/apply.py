#!/usr/bin/env python3
"""Добавляет режим учёбы в проект-оболочку proj/. Запускать из корня репозитория."""
import pathlib
import shutil

MAIN = pathlib.Path("proj/app/src/main")
JAVA = MAIN / "java/alpaca/docx/view"


def patch(path, old, new):
    t = path.read_text(encoding="utf-8")
    assert t.count(old) == 1, f"{path}: ожидалось ровно одно вхождение: {old!r}, найдено {t.count(old)}"
    path.write_text(t.replace(old, new, 1), encoding="utf-8")


for f in ("Focus.java", "FocusService.java", "FocusBridge.java"):
    shutil.copy(f"focus/{f}", JAVA / f)
shutil.copy("focus/focus.js", MAIN / "assets/focus.js")

# страница: подключаем скрипт
patch(MAIN / "assets/index.html", "</body>", '<script src="focus.js"></script></body>')

# версия
patch(pathlib.Path("proj/app/build.gradle.kts"), "versionCode = 4", "versionCode = 5")

# манифест
m = MAIN / "AndroidManifest.xml"
patch(m, '<uses-permission android:name="android.permission.INTERNET"/>',
      '<uses-permission android:name="android.permission.INTERNET"/>\n'
      '    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW"/>\n'
      '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>\n'
      '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE"/>\n'
      '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>')
patch(m, 'android:launchMode="singleTop"', 'android:launchMode="singleTask"')
patch(m, "<!-- Кнопка «Поделиться» -->",
      '<!-- Можно выбрать лаунчером -->\n'
      '                    <intent-filter>\n'
      '                        <action android:name="android.intent.action.MAIN"/>\n'
      '                        <category android:name="android.intent.category.HOME"/>\n'
      '                        <category android:name="android.intent.category.DEFAULT"/>\n'
      '                    </intent-filter>\n\n'
      '                    <!-- Кнопка «Поделиться» -->')
patch(m, "</application>",
      '    <service\n'
      '            android:name=".FocusService"\n'
      '            android:exported="false"\n'
      '            android:foregroundServiceType="specialUse">\n'
      '            <property\n'
      '                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"\n'
      '                android:value="study_focus_lock"/>\n'
      '        </service>\n'
      '    </application>')

# MainActivity
a = JAVA / "MainActivity.java"
patch(a, "web = new WebView(this);",
      'web = new WebView(this);\n        web.addJavascriptInterface(new FocusBridge(this), "Focus");')
# выбор файла: в режиме учёбы закрыт полностью (иначе через него можно уйти в проводник)
patch(a, "if (chooserCb != null) chooserCb.onReceiveValue(null);",
      "if (Focus.on(MainActivity.this)) { cb.onReceiveValue(null); return true; }\n"
      "                    Focus.suppress();\n"
      "                    if (chooserCb != null) chooserCb.onReceiveValue(null);")
# внешние ссылки: в режиме учёбы не открываем браузер
patch(a, 'if ("appassets.androidplatform.net".equals(u.getHost())) return false;',
      'if ("appassets.androidplatform.net".equals(u.getHost())) return false;\n'
      "                          if (Focus.on(MainActivity.this)) return true;")

BLOCK = '''// ---------- режим учёбы ----------
    private final android.os.Handler fh = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable fTick = new Runnable() {
        @Override
        public void run() {
            if (Focus.on(MainActivity.this)) {
                Focus.expireSuppress();
                if (Focus.tick(MainActivity.this)) onFocusDone(); else pushFocus();
            }
            fh.postDelayed(this, 1000);
        }
    };

    @Override
    protected void onResume() {
        super.onResume();
        Focus.clearSuppress();
        Focus.setFg(this, true);
        if (Focus.on(this)) {
            startFocus(false);
        } else {
            try { stopLockTask(); } catch (Exception ignored) { }
            if (web != null) web.evaluateJavascript("window.__focus&&window.__focus(0,0,0)", null);
        }
        fh.removeCallbacks(fTick);
        fh.post(fTick);
    }

    @Override
    protected void onPause() {
        fh.removeCallbacks(fTick);
        Focus.setFg(this, false);
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // плавающее окно / боковая панель забирают фокус: время не идёт, приложение возвращается
        if (Focus.on(this)) Focus.setFg(this, hasFocus);
    }

    @Override
    public void onBackPressed() {
        if (Focus.on(this)) return;   // в режиме учёбы «Назад» не работает
        super.onBackPressed();
    }

    void startFocus(boolean pin) {
        try {
            Intent i = new Intent(this, FocusService.class);
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
        } catch (Exception ignored) { }
        if (pin) {
            Focus.suppress();
            try { startLockTask(); } catch (Exception ignored) { }   // закрепление экрана, если телефон разрешит
        }
    }

    void pushFocus() {
        if (web == null) return;
        web.evaluateJavascript("window.__focus&&window.__focus(" + Focus.remain(this) + ","
                + Focus.total(this) + ",1)", null);
    }

    private void onFocusDone() {
        try { stopLockTask(); } catch (Exception ignored) { }
        if (web != null) web.evaluateJavascript("window.__focus&&window.__focus(0,0,0)", null);
    }

    '''
patch(a, "// ---------- приём файла ----------", BLOCK + "// ---------- приём файла ----------")
print("focus: готово")
