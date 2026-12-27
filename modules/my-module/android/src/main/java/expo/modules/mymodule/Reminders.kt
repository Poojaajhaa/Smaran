package expo.modules.mymodule

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object Reminders {
  const val ACTION_FIRE = "expo.modules.mymodule.REMIND_FIRE"
  const val ACTION_SNOOZE = "expo.modules.mymodule.REMIND_SNOOZE"
  const val ACTION_DONE = "expo.modules.mymodule.REMIND_DONE"
  const val LEAD_MIN = 5L     // Send the notification this many minutes before the task.
  const val SNOOZE_MIN = 5L   // Wait this many minutes before repeating a snoozed reminder.
  private const val CHANNEL = "smaran_reminders"

  private fun alarms(ctx: Context) = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  private fun notifs(ctx: Context) =
    ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun canExact(ctx: Context): Boolean =
    if (Build.VERSION.SDK_INT >= 31) alarms(ctx).canScheduleExactAlarms() else true

  private fun pending(ctx: Context, action: String, id: String, title: String, at: Long): PendingIntent {
    val i = Intent(ctx, ReminderReceiver::class.java)
      .setAction(action)
      .setData(Uri.parse("smaran://reminder/" + Uri.encode(id)))
      .putExtra("id", id)
      .putExtra("title", title)
      .putExtra("at", at)
    return PendingIntent.getBroadcast(
      ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun scheduleAt(ctx: Context, id: String, title: String, at: Long, triggerAt: Long) {
    val pi = pending(ctx, ACTION_FIRE, id, title, at)
    val am = alarms(ctx)
    try {
      if (canExact(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
      else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
    }
  }

  private fun cancelAlarm(ctx: Context, id: String) {
    alarms(ctx).cancel(pending(ctx, ACTION_FIRE, id, "", 0L))
  }

  fun clearAlert(ctx: Context, id: String) {
    val p = Store.prefs(ctx)
    val cur = p.getString("alert", null) ?: return
    try {
      if (JSONObject(cur).getString("id") == id) p.edit().remove("alert").apply()
    } catch (e: Exception) {
      p.edit().remove("alert").apply()
    }
  }

  fun dismiss(ctx: Context, id: String) {
    notifs(ctx).cancel(id.hashCode())
    clearAlert(ctx, id)
  }

  fun cancel(ctx: Context, id: String) {
    cancelAlarm(ctx, id)
    dismiss(ctx, id)
  }

  // JS sends all tasks with a date and time as [{id, title, at}], where at is in milliseconds.
  fun syncAll(ctx: Context, json: String) {
    val p = Store.prefs(ctx)
    val now = System.currentTimeMillis()

    val old = JSONArray(p.getString("reminders", "[]"))
    val oldIds = HashSet<String>()
    for (i in 0 until old.length()) {
      val id = old.getJSONObject(i).getString("id")
      oldIds.add(id)
      cancelAlarm(ctx, id)
    }

    val doneArr = JSONArray(p.getString("done_ids", "[]"))
    val done = HashSet<String>()
    for (i in 0 until doneArr.length()) done.add(doneArr.getString(i))

    val notified = HashSet<String>(p.getStringSet("notified", emptySet()) ?: emptySet())
    val snoozes = JSONObject(p.getString("snoozes", "{}"))

    val incoming = JSONArray(json)
    val keep = JSONArray()
    val keepKeys = HashSet<String>()
    val newIds = HashSet<String>()

    for (i in 0 until incoming.length()) {
      val o = incoming.getJSONObject(i)
      val id = o.getString("id")
      if (done.contains(id)) continue
      val title = o.optString("title", "Task")
      val at = o.getLong("at")
      val key = "$id@$at"
      val snoozeAt = snoozes.optLong(key, 0L)
      if (at <= now && snoozeAt <= now) continue   // The task time has passed.
      keep.put(o)
      keepKeys.add(key)
      newIds.add(id)

      var trigger = at - LEAD_MIN * 60_000
      if (snoozeAt > now) {
        trigger = snoozeAt
      } else if (trigger <= now) {
        if (notified.contains(key)) continue       // The reminder was already sent.
        trigger = now + 1500                        // Less than five minutes remain; trigger now.
      }
      scheduleAt(ctx, id, title, at, trigger)
    }

    for (id in oldIds) if (!newIds.contains(id)) dismiss(ctx, id)

    val newSnoozes = JSONObject()
    val keys = snoozes.keys()
    while (keys.hasNext()) {
      val k = keys.next()
      if (keepKeys.contains(k)) newSnoozes.put(k, snoozes.getLong(k))
    }
    p.edit()
      .putString("reminders", keep.toString())
      .putStringSet("notified", notified.filter { keepKeys.contains(it) }.toHashSet())
      .putString("snoozes", newSnoozes.toString())
      .apply()
  }

  // Restore alarms after a restart or app update.
  fun rescheduleAll(ctx: Context) {
    syncAll(ctx, Store.prefs(ctx).getString("reminders", "[]") ?: "[]")
  }

  fun notify(ctx: Context, id: String, title: String, at: Long) {
    val p = Store.prefs(ctx)
    val rem = JSONArray(p.getString("reminders", "[]"))
    var present = false
    for (i in 0 until rem.length()) if (rem.getJSONObject(i).getString("id") == id) present = true
    if (!present) return

    val notified = HashSet<String>(p.getStringSet("notified", emptySet()) ?: emptySet())
    notified.add("$id@$at")
    p.edit().putStringSet("notified", notified).apply()

    // card par banner dikhane ke liye
    p.edit()
      .putString("alert", JSONObject().put("id", id).put("title", title).put("at", at).toString())
      .apply()
    try {
      if (p.getBoolean("enabled", false) && Settings.canDrawOverlays(ctx)) {
        ContextCompat.startForegroundService(ctx, Intent(ctx, OverlayService::class.java))
      }
    } catch (e: Exception) {}

    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
      != PackageManager.PERMISSION_GRANTED
    ) return

    val nm = notifs(ctx)
    if (Build.VERSION.SDK_INT >= 26) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL, "Task reminders", NotificationManager.IMPORTANCE_DEFAULT)
      )
    }
    val now = System.currentTimeMillis()
    val mins = ((at - now + 59_999) / 60_000).coerceAtLeast(0L)
    val clock = SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date(at))
    val text = if (mins <= 0L) "It's time: $clock" else "Starts in $mins min ($clock)"

    val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
    val openPi = open?.let {
      PendingIntent.getActivity(
        ctx, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }
    val n = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle(title)
      .setContentText(text)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setAutoCancel(true)
      .setContentIntent(openPi)
      .addAction(0, "Snooze $SNOOZE_MIN min", pending(ctx, ACTION_SNOOZE, id, title, at))
      .addAction(0, "Done", pending(ctx, ACTION_DONE, id, title, at))
      .build()
    nm.notify(id.hashCode(), n)
  }

  fun snooze(ctx: Context, id: String, title: String, at: Long) {
    val p = Store.prefs(ctx)
    val trigger = System.currentTimeMillis() + SNOOZE_MIN * 60_000
    val s = JSONObject(p.getString("snoozes", "{}"))
    s.put("$id@$at", trigger)
    p.edit().putString("snoozes", s.toString()).apply()
    dismiss(ctx, id)
    scheduleAt(ctx, id, title, at, trigger)
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val id = intent.getStringExtra("id") ?: return
    val title = intent.getStringExtra("title") ?: "Task"
    val at = intent.getLongExtra("at", 0L)
    when (intent.action) {
      Reminders.ACTION_FIRE -> Reminders.notify(ctx, id, title, at)
      Reminders.ACTION_SNOOZE -> Reminders.snooze(ctx, id, title, at)
      Reminders.ACTION_DONE -> {
        Reminders.dismiss(ctx, id)
        Store.markDone(ctx, id)
      }
    }
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val a = intent.action
    if (a != Intent.ACTION_BOOT_COMPLETED && a != Intent.ACTION_MY_PACKAGE_REPLACED) return
    try { Reminders.rescheduleAll(ctx) } catch (e: Exception) {}
    try {
      val p = Store.prefs(ctx)
      if (p.getBoolean("enabled", false) && Settings.canDrawOverlays(ctx)) {
        p.edit().putBoolean("hidden", false).apply()
        ContextCompat.startForegroundService(ctx, Intent(ctx, OverlayService::class.java))
      }
    } catch (e: Exception) {}
  }
}
