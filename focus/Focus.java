package alpaca.docx.view;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;

/** Состояние режима учёбы. Время идёт только пока приложение на экране. */
final class Focus {
    static volatile boolean fg = false;     // активность сейчас на экране
    private static volatile boolean sup = false;  // временно не возвращать (выбор файла, экран разрешений)
    private static volatile long supAt = 0;
    private static long fgSince = 0;

    private static SharedPreferences p(Context c) {
        return c.getApplicationContext().getSharedPreferences("focus", Context.MODE_PRIVATE);
    }

    static boolean on(Context c) { return p(c).getBoolean("on", false); }
    static long remain(Context c) { return p(c).getLong("remain", 0); }
    static long total(Context c) { return p(c).getLong("total", 0); }

    static void suppress() { sup = true; supAt = SystemClock.elapsedRealtime(); }
    /** Пауза на возврат действует не дольше 45 секунд: дыры для побега нет. */
    static boolean suppressed() { return sup && SystemClock.elapsedRealtime() - supAt < 45000; }
    static void clearSuppress() { sup = false; }
    static void expireSuppress() {
        if (fg && SystemClock.elapsedRealtime() - supAt > 3000) sup = false;
    }

    static synchronized void start(Context c, long ms) {
        long now = System.currentTimeMillis();
        p(c).edit()
                .putBoolean("on", true)
                .putLong("total", ms)
                .putLong("remain", ms)
                .putLong("deadline", now + ms * 3)   // предохранитель: максимум в 3 раза дольше выбранного
                .apply();
        fgSince = fg ? SystemClock.elapsedRealtime() : 0;
    }

    /** Списывает время. true — режим только что закончился. */
    static synchronized boolean tick(Context c) {
        SharedPreferences sp = p(c);
        if (!sp.getBoolean("on", false)) return false;
        long now = SystemClock.elapsedRealtime();
        long rem = sp.getLong("remain", 0);
        if (fg && fgSince > 0) rem -= now - fgSince;
        fgSince = fg ? now : 0;
        boolean done = rem <= 0 || System.currentTimeMillis() > sp.getLong("deadline", Long.MAX_VALUE);
        if (done) {
            stop(c);
            return true;
        }
        sp.edit().putLong("remain", rem).apply();
        return false;
    }

    static synchronized void setFg(Context c, boolean v) {
        if (v) {
            fg = true;
            fgSince = SystemClock.elapsedRealtime();
        } else {
            tick(c);
            fg = false;
            fgSince = 0;
        }
    }

    static synchronized void stop(Context c) {
        p(c).edit().putBoolean("on", false).putLong("remain", 0).apply();
        try {
            c.getApplicationContext().stopService(new Intent(c.getApplicationContext(), FocusService.class));
        } catch (Exception ignored) { }
    }
}
