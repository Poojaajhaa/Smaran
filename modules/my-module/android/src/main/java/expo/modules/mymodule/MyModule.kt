package expo.modules.mymodule

import android.app.AppOpsManager
import android.app.WallpaperManager
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

class MyModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw Exception("App context not available")

  private val prefs
    get() = Store.prefs(ctx)

  @Suppress("DEPRECATION")
  private fun usageAllowed(): Boolean {
    val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= 29)
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    else
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    return mode == AppOpsManager.MODE_ALLOWED
  }

  override fun definition() = ModuleDefinition {
    Name("MyModule")

    AsyncFunction("setWallpaper") { path: String, target: String ->
      val bitmap = BitmapFactory.decodeFile(path.removePrefix("file://"))
        ?: throw Exception("Could not read the image file")
      val flag = when (target) {
        "lock" -> WallpaperManager.FLAG_LOCK
        "both" -> WallpaperManager.FLAG_SYSTEM or WallpaperManager.FLAG_LOCK
        else -> WallpaperManager.FLAG_SYSTEM
      }
      WallpaperManager.getInstance(ctx).setBitmap(bitmap, null, true, flag)
    }

    Function("hasOverlayPermission") { Settings.canDrawOverlays(ctx) }

    Function("requestOverlayPermission") {
      val i = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:" + ctx.packageName)
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
    }

    Function("hasUsageAccess") { usageAllowed() }

    Function("requestUsageAccess") {
      ctx.startActivity(
        Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    Function("isOverlayEnabled") { prefs.getBoolean("enabled", false) }

    Function("startOverlay") {
      prefs.edit().putBoolean("enabled", true).putBoolean("hidden", false).apply()
      ContextCompat.startForegroundService(ctx, Intent(ctx, OverlayService::class.java))
    }

    Function("stopOverlay") {
      prefs.edit().putBoolean("enabled", false).apply()
      ctx.stopService(Intent(ctx, OverlayService::class.java))
    }

    Function("setOverlayTasks") { json: String ->
      val done = JSONArray(prefs.getString("done_ids", "[]"))
      val doneSet = (0 until done.length()).map { done.getString(it) }.toSet()
      val incoming = JSONArray(json)
      val out = JSONArray()
      val seen = HashSet<String>()
      for (i in 0 until incoming.length()) {
        val o = incoming.getJSONObject(i)
        val id = o.getString("id")
        if (!doneSet.contains(id)) {
          out.put(o)
          seen.add(id)
        }
      }
      val pend = JSONArray(prefs.getString("pending_adds", "[]"))
      for (i in 0 until pend.length()) {
        val p = pend.getJSONObject(i)
        val id = p.getString("id")
        if (!seen.contains(id) && !doneSet.contains(id)) {
          out.put(JSONObject().put("id", id).put("title", p.getString("text")).put("slot", "Anytime"))
        }
      }
      prefs.edit().putString("tasks", out.toString()).apply()
    }

    Function("takeCompletedIds") {
      val s = prefs.getString("done_ids", "[]") ?: "[]"
      prefs.edit().putString("done_ids", "[]").apply()
      s
    }

    Function("takeNewTasks") {
      val s = prefs.getString("pending_adds", "[]") ?: "[]"
      prefs.edit().putString("pending_adds", "[]").apply()
      s
    }

    // JS sends tasks with a date and time as [{id, title, at(millis)}].
    Function("setReminders") { json: String -> Reminders.syncAll(ctx, json) }

    Function("canExactAlarms") { Reminders.canExact(ctx) }

    Function("requestExactAlarm") {
      if (Build.VERSION.SDK_INT >= 31) {
        ctx.startActivity(
          Intent(
            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
            Uri.parse("package:" + ctx.packageName)
          ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }
  }
}
