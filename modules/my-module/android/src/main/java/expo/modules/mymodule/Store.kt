package expo.modules.mymodule

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

object Store {
  fun prefs(ctx: Context): SharedPreferences =
    ctx.getSharedPreferences("smaran_overlay", Context.MODE_PRIVATE)

  // Add a task from the card or voice; JS later parses it into the app task list.
  fun addTask(ctx: Context, text: String): String {
    val p = prefs(ctx)
    val id = "c" + System.currentTimeMillis()
    val tasks = JSONArray(p.getString("tasks", "[]"))
      .put(JSONObject().put("id", id).put("title", text).put("slot", "Anytime"))
    val pending = JSONArray(p.getString("pending_adds", "[]"))
      .put(JSONObject().put("id", id).put("text", text))
    p.edit()
      .putString("pending_adds", pending.toString())
      .putString("tasks", tasks.toString())
      .apply()
    return id
  }

  fun markDone(ctx: Context, id: String) {
    val p = prefs(ctx)
    val done = JSONArray(p.getString("done_ids", "[]")).put(id)

    val arr = JSONArray(p.getString("tasks", "[]"))
    val left = JSONArray()
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.getString("id") != id) left.put(o)
    }
    val pend = JSONArray(p.getString("pending_adds", "[]"))
    val keepPend = JSONArray()
    for (i in 0 until pend.length()) {
      val o = pend.getJSONObject(i)
      if (o.getString("id") != id) keepPend.put(o)
    }
    val rem = JSONArray(p.getString("reminders", "[]"))
    val keepRem = JSONArray()
    for (i in 0 until rem.length()) {
      val o = rem.getJSONObject(i)
      if (o.getString("id") != id) keepRem.put(o)
    }
    p.edit()
      .putString("done_ids", done.toString())
      .putString("pending_adds", keepPend.toString())
      .putString("reminders", keepRem.toString())
      .putString("tasks", left.toString())
      .apply()
    Reminders.cancel(ctx, id)
  }

  // Mark the first task whose title contains every spoken word as done.
  fun completeByWords(ctx: Context, words: List<String>): String? {
    val arr = JSONArray(prefs(ctx).getString("tasks", "[]"))
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      val title = o.getString("title").lowercase(Locale.getDefault())
      if (words.isNotEmpty() && words.all { title.contains(it) }) {
        markDone(ctx, o.getString("id"))
        return o.getString("title")
      }
    }
    return null
  }

  // Handles voice commands such as "add a task" or "done gym" and returns display text.
  fun handleVoice(ctx: Context, spoken: String): String {
    val t = spoken.trim()
    val m = Regex("^(done|complete|completed|finish|remove|delete)\\s+(.+)$", RegexOption.IGNORE_CASE).find(t)
    if (m != null) {
      val skip = setOf("the", "a", "an", "my", "task")
      val words = m.groupValues[2].lowercase(Locale.getDefault())
        .split(Regex("\\s+")).filter { it.isNotBlank() && it !in skip }
      val title = completeByWords(ctx, words)
      return if (title != null) "Done: $title" else "No task found: ${m.groupValues[2]}"
    }
    var clean = t.replace(Regex("^(add task|add|new task|create)\\s+", RegexOption.IGNORE_CASE), "").trim()
    if (clean.isEmpty()) return "Didn't catch a task"
    clean = clean.replaceFirstChar { it.uppercase() }
    addTask(ctx, clean)
    return "Added: $clean"
  }
}
