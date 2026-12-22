package com.recipevault.app;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.Build;

/** מציג התראת סיום טיימר גם כשהאפליקציה סגורה או המסך כבוי. */
public class TimerReceiver extends BroadcastReceiver {
    static final String CHANNEL = "timers";

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "טיימרים לבישול", NotificationManager.IMPORTANCE_HIGH);
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 500, 250, 500, 250, 500});
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override public void onReceive(Context c, Intent i) {
        createChannel(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL)
                : new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setDefaults(Notification.DEFAULT_ALL);
        b.setSmallIcon(R.drawable.ic_timer).setContentTitle("הטיימר נגמר").setContentText(i.getStringExtra("label"))
                .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setContentIntent(open(c));
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(i.getIntExtra("id", 0), b.build());
    }
}
