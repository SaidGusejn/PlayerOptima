package alpaca.docx.view;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

/** Пока идёт режим учёбы, возвращает приложение на экран, если ты из него ушёл. */
public class FocusService extends Service {
    private final Handler h = new Handler(Looper.getMainLooper());
    private View dot;
    private long lastLaunch = 0;

    private final Runnable loop = new Runnable() {
        @Override
        public void run() {
            Context c = FocusService.this;
            if (!Focus.on(c) || Focus.tick(c)) {
                stopSelf();
                return;
            }
            bringBack();
            h.postDelayed(this, 600);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel("focus", "Режим учёбы",
                    NotificationManager.IMPORTANCE_LOW));
        }
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, "focus") : new Notification.Builder(this);
        b.setContentTitle("Режим учёбы")
                .setContentText("Приложение вернётся, пока не досидишь время")
                .setSmallIcon(android.R.drawable.ic_lock_lock)
                .setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, 0,
                        new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(77, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(77, b.build());
        }
        addDot();
        h.removeCallbacks(loop);
        h.post(loop);
        return START_STICKY;
    }

    /** Невидимое окно 1×1: с ним Android разрешает запускать экран из фона. */
    private void addDot() {
        if (dot != null || !Settings.canDrawOverlays(this)) return;
        try {
            WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
            int type = Build.VERSION.SDK_INT >= 26
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(1, 1, type,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START;
            View v = new View(this);
            wm.addView(v, lp);
            dot = v;
        } catch (Exception ignored) {
            dot = null;
        }
    }

    private void bringBack() {
        if (Focus.fg || Focus.suppressed()) return;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (!pm.isInteractive() || km.isKeyguardLocked()) return;   // экран выключен или заблокирован
        int m = am.getMode();                                        // звонок не перебиваем
        if (m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_RINGTONE
                || m == AudioManager.MODE_IN_COMMUNICATION) return;
        long now = SystemClock.elapsedRealtime();
        if (now - lastLaunch < 1200) return;
        lastLaunch = now;
        try {
            startActivity(new Intent(this, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        } catch (Exception ignored) { }
    }

    @Override
    public void onDestroy() {
        h.removeCallbacks(loop);
        if (dot != null) {
            try {
                ((WindowManager) getSystemService(WINDOW_SERVICE)).removeView(dot);
            } catch (Exception ignored) { }
            dot = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
