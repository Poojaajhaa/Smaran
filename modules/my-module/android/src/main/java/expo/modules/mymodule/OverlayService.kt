package expo.modules.mymodule

import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.WallpaperManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs

// Close the input when Back is pressed in typing mode.
private class BackAwareLayout(ctx: Context, private val onBack: () -> Unit) : LinearLayout(ctx) {
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
      onBack()
      return true
    }
    return super.dispatchKeyEvent(event)
  }
}

class OverlayService : Service() {
  companion object {
    const val FLAGS_PASSIVE =
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
    const val FLAGS_TYPING = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
  }

  private lateinit var wm: WindowManager
  private lateinit var prefs: SharedPreferences
  private lateinit var params: WindowManager.LayoutParams
  private val handler = Handler(Looper.getMainLooper())
  private val tickHandler = Handler(Looper.getMainLooper())
  private var root: View? = null
  private var expanded = true
  private var celebrating = false
  private var adding = false
  private var draft = ""
  private var hadTasks = false
  private var input: EditText? = null
  private var onHome = true
  private var homePkg: String? = null

  private val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
    if (key == "alert" && activeAlert() != null) {
      expanded = true
      adding = false
    }
    if (key == "tasks" || key == "alert") render()
  }

  private val colorsListener =
    WallpaperManager.OnColorsChangedListener { _, _ -> handler.post { render() } }

  // ---------- Show only on the home screen ----------

  private fun homePackage(): String? {
    if (homePkg == null) {
      val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      homePkg = packageManager
        .resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)
        ?.activityInfo?.packageName
    }
    return homePkg
  }

  @Suppress("DEPRECATION")
  private fun hasUsageAccess(): Boolean {
    val ops = getSystemService(APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= 29)
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), packageName)
    else
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), packageName)
    return mode == AppOpsManager.MODE_ALLOWED
  }

  @Suppress("DEPRECATION")
  private fun foregroundPackage(): String? {
    val usm = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
    val now = System.currentTimeMillis()
    val events = usm.queryEvents(now - 15_000, now)
    val e = UsageEvents.Event()
    var last: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      if (e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) last = e.packageName
    }
    return last
  }

  private val visibilityTick = object : Runnable {
    override fun run() {
      try {
        if (hasUsageAccess()) {
          val pkg = foregroundPackage()
          if (pkg != null && pkg != "com.android.systemui") {
            val home = pkg == homePackage()
            if (home != onHome) {
              onHome = home
              render()
            }
          }
        } else if (!onHome) {
          onHome = true
          render()
        }
      } catch (e: Exception) {}
      try {
        if (prefs.getString("alert", null) != null && activeAlert() == null) {
          prefs.edit().remove("alert").apply()
        }
      } catch (e: Exception) {}
      tickHandler.postDelayed(this, 1000)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    wm = getSystemService(WINDOW_SERVICE) as WindowManager
    prefs = getSharedPreferences("smaran_overlay", MODE_PRIVATE)
    params = newParams()
    startAsForeground()
    prefs.registerOnSharedPreferenceChangeListener(listener)
    if (Build.VERSION.SDK_INT >= 27) {
      try {
        WallpaperManager.getInstance(this).addOnColorsChangedListener(colorsListener, handler)
      } catch (e: Exception) {}
    }
    tickHandler.postDelayed(visibilityTick, 1000)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    render()
    return START_STICKY
  }

  override fun onDestroy() {
    prefs.unregisterOnSharedPreferenceChangeListener(listener)
    if (Build.VERSION.SDK_INT >= 27) {
      try {
        WallpaperManager.getInstance(this).removeOnColorsChangedListener(colorsListener)
      } catch (e: Exception) {}
    }
    tickHandler.removeCallbacksAndMessages(null)
    removeCard()
    super.onDestroy()
  }

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
  private fun screenW() = resources.displayMetrics.widthPixels
  private fun screenH() = resources.displayMetrics.heightPixels

  @Suppress("DEPRECATION")
  private fun overlayType(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    else
      WindowManager.LayoutParams.TYPE_PHONE

  private fun startAsForeground() {
    val channel = "smaran_overlay"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
      nm.createNotificationChannel(
        NotificationChannel(channel, "Smaran card", NotificationManager.IMPORTANCE_MIN)
      )
    }
    val n = NotificationCompat.Builder(this, channel)
      .setContentTitle("Smaran card is on")
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setOngoing(true)
      .build()
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(1, n)
    }
  }

  private fun newParams(): WindowManager.LayoutParams =
    WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      overlayType(),
      FLAGS_PASSIVE,
      PixelFormat.TRANSLUCENT
    ).apply { gravity = Gravity.TOP or Gravity.START }

  private fun useCardParams() {
    val w = screenW()
    params.width = (w * 0.78).toInt()
    params.x = (w - params.width) / 2
    params.y = prefs.getInt("y", dp(120))
  }

  private fun useBubbleParams() {
    params.width = WindowManager.LayoutParams.WRAP_CONTENT
    params.x = prefs.getInt("bx", screenW() - dp(70))
    params.y = prefs.getInt("by", dp(220))
  }

  // Use a dark card on a light wallpaper and a light card on a dark wallpaper.
  private fun wallpaperIsLight(): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= 27) {
        val c = WallpaperManager.getInstance(this)
          .getWallpaperColors(WallpaperManager.FLAG_SYSTEM)
        if (c != null) {
          val col = c.primaryColor.toArgb()
          val lum = (0.299 * Color.red(col) + 0.587 * Color.green(col) +
            0.114 * Color.blue(col)) / 255
          return lum > 0.55
        }
      }
      false
    } catch (e: Exception) {
      false
    }
  }

  private fun cardIsDark(): Boolean = when (prefs.getString("mode", "auto")) {
    "dark" -> true
    "light" -> false
    else -> wallpaperIsLight()
  }

  // task time se 5 min pehle ka reminder, card par banner
  private data class Alert(val id: String, val title: String, val at: Long)

  private fun activeAlert(): Alert? {
    val raw = prefs.getString("alert", null) ?: return null
    return try {
      val o = JSONObject(raw)
      val a = Alert(o.getString("id"), o.optString("title", "Task"), o.getLong("at"))
      if (System.currentTimeMillis() > a.at + 5 * 60_000) null else a
    } catch (e: Exception) {
      null
    }
  }

  private data class OTask(val id: String, val title: String, val slot: String)

  private fun readTasks(): List<OTask> {
    val arr = JSONArray(prefs.getString("tasks", "[]"))
    return (0 until arr.length()).map {
      val o = arr.getJSONObject(it)
      OTask(o.getString("id"), o.getString("title"), o.optString("slot", "Anytime"))
    }
  }

  private fun render() {
    val alertOn = activeAlert() != null
    if ((prefs.getBoolean("hidden", false) && !alertOn) || !onHome) {
      removeCard()
      return
    }
    val tasks = readTasks()
    if (tasks.isEmpty()) {
      if (celebrating) return
      if (hadTasks) {
        hadTasks = false
        showDone()
        return
      }
      if (adding) show(buildCard(tasks), false) else show(buildBubble(tasks), true)
      return
    }
    hadTasks = true
    celebrating = false
    handler.removeCallbacksAndMessages(null)
    if (expanded) show(buildCard(tasks), false) else show(buildBubble(tasks), true)
  }

  private fun show(view: View, bubble: Boolean) {
    if (bubble) useBubbleParams() else useCardParams()
    params.flags = if (adding && !bubble) FLAGS_TYPING else FLAGS_PASSIVE
    params.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN
    root?.let { try { wm.removeView(it) } catch (_: Exception) {} }
    root = view
    try {
      wm.addView(view, params)
    } catch (e: Exception) {
      root = null
      return
    }
    if (adding && !bubble) focusInput()
  }

  private fun focusInput() {
    val f = input ?: return
    f.post {
      f.requestFocus()
      try {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.showSoftInput(f, InputMethodManager.SHOW_IMPLICIT)
      } catch (e: Exception) {}
    }
  }

  private fun hideKeyboard() {
    val f = input ?: return
    try {
      val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
      imm.hideSoftInputFromWindow(f.windowToken, 0)
    } catch (e: Exception) {}
  }

  private fun exitAdding() {
    if (!adding) return
    hideKeyboard()
    adding = false
    render()
  }

  private fun removeCard() {
    handler.removeCallbacksAndMessages(null)
    root?.let { try { wm.removeView(it) } catch (_: Exception) {} }
    root = null
    input = null
    adding = false
    celebrating = false
  }

  // The close button hides the card; reopening the app shows it again.
  private fun hideCard() {
    hideKeyboard()
    prefs.edit().putBoolean("hidden", true).apply()
    removeCard()
  }

  private fun launchVoice() {
    try {
      startActivity(
        Intent(this, VoiceActivity::class.java)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      )
    } catch (e: Exception) {}
  }

  private class Palette(dark: Boolean) {
    val bg = Color.parseColor(if (dark) "#E61C1C24" else "#F2FFFFFF")
    val text = Color.parseColor(if (dark) "#F4F4F5" else "#3B2314")
    val muted = Color.parseColor(if (dark) "#B3F4F4F5" else "#993B2314")
    val accent = Color.parseColor(if (dark) "#D2A679" else "#6F4E37")
    val stroke = Color.parseColor(if (dark) "#40FFFFFF" else "#33000000")
  }

  private fun baseCard(p: Palette, onBack: (() -> Unit)? = null): LinearLayout {
    val l: LinearLayout = if (onBack != null) BackAwareLayout(this, onBack) else LinearLayout(this)
    return l.apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(12), dp(8), dp(12), dp(10))
      background = GradientDrawable().apply {
        cornerRadius = dp(18).toFloat()
        setColor(p.bg)
        setStroke(dp(1), p.stroke)
      }
    }
  }

  private fun label(text: String, size: Float, color: Int, bold: Boolean = false) =
    TextView(this).apply {
      this.text = text
      textSize = size
      setTextColor(color)
      if (bold) setTypeface(typeface, Typeface.BOLD)
    }

  // ---------- DONE / BUBBLE / CARD ----------

  private fun finishDone() {
    handler.removeCallbacksAndMessages(null)
    celebrating = false
    render()
  }

  private fun showDone() {
    celebrating = true
    val p = Palette(cardIsDark())
    val card = baseCard(p)
    card.gravity = Gravity.CENTER
    card.setPadding(dp(14), dp(18), dp(14), dp(18))
    card.addView(label("All tasks done 🎉", 17f, p.text, true))
    card.addView(label("Enjoy your free time", 12f, p.muted))
    card.setOnClickListener { finishDone() }
    show(card, false)
    handler.postDelayed({ finishDone() }, 2500)
  }

  private fun buildBubble(tasks: List<OTask>): View {
    val p = Palette(cardIsDark())
    val size = dp(52)
    val bubble = TextView(this).apply {
      text = if (tasks.isEmpty()) "+" else if (tasks.size > 9) "9+" else "${tasks.size}"
      textSize = 22f
      gravity = Gravity.CENTER
      setTextColor(Color.WHITE)
      setTypeface(typeface, Typeface.BOLD)
      minWidth = size
      minHeight = size
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(p.accent)
      }
    }
    bubble.setOnTouchListener(object : View.OnTouchListener {
      var sx = 0
      var sy = 0
      var rx = 0f
      var ry = 0f
      var moved = false
      override fun onTouch(v: View, e: MotionEvent): Boolean {
        when (e.action) {
          MotionEvent.ACTION_DOWN -> {
            sx = params.x; sy = params.y; rx = e.rawX; ry = e.rawY; moved = false
          }
          MotionEvent.ACTION_MOVE -> {
            val dx = e.rawX - rx
            val dy = e.rawY - ry
            if (abs(dx) > dp(6) || abs(dy) > dp(6)) moved = true
            if (moved) {
              params.x = (sx + dx).toInt().coerceIn(0, screenW() - size)
              params.y = (sy + dy).toInt().coerceIn(0, screenH() - size)
              root?.let { try { wm.updateViewLayout(it, params) } catch (_: Exception) {} }
            }
          }
          MotionEvent.ACTION_UP -> {
            if (moved) {
              params.x = if (params.x + size / 2 < screenW() / 2) 0 else screenW() - size
              root?.let { try { wm.updateViewLayout(it, params) } catch (_: Exception) {} }
              prefs.edit().putInt("bx", params.x).putInt("by", params.y).apply()
            } else {
              expanded = true
              if (tasks.isEmpty()) adding = true
              render()
            }
          }
        }
        return true
      }
    })
    return bubble
  }

  private fun quickAdd() {
    val text = draft.trim()
    if (text.isEmpty()) return
    hideKeyboard()
    adding = false
    draft = ""
    Store.addTask(this, text)   // The listener calls render() when "tasks" changes.
  }

  private fun buildCard(tasks: List<OTask>): LinearLayout {
    val dark = cardIsDark()
    val p = Palette(dark)
    val card = baseCard(p) { exitAdding() }

    val header = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(0, 0, 0, dp(4))
    }
    val titleText = if (tasks.isEmpty()) "Smaran" else "Smaran  ·  ${tasks.size}"
    header.addView(
      label(titleText, 14f, p.text, true),
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    )

    fun iconBtn(t: String, onClick: () -> Unit) = label(t, 16f, p.accent).apply {
      setPadding(dp(6), dp(4), dp(6), dp(4))
      setOnClickListener { onClick() }
    }
    header.addView(iconBtn(if (adding) "←" else "+") {
      if (adding) exitAdding() else {
        adding = true
        render()
      }
    })
    header.addView(iconBtn("🎤") { launchVoice() })
    val mode = prefs.getString("mode", "auto") ?: "auto"
    header.addView(iconBtn(when (mode) { "light" -> "☀️"; "dark" -> "🌙"; else -> "🌗" }) {
      val next = when (mode) { "auto" -> "light"; "light" -> "dark"; else -> "auto" }
      prefs.edit().putString("mode", next).apply()
      render()
    })
    header.addView(iconBtn("▾") {
      expanded = false
      adding = false
      render()
    })
    header.addView(iconBtn("✕") { hideCard() })
    card.addView(header)

    header.setOnTouchListener(object : View.OnTouchListener {
      var startY = 0
      var startRaw = 0f
      override fun onTouch(v: View, e: MotionEvent): Boolean {
        when (e.action) {
          MotionEvent.ACTION_DOWN -> { startY = params.y; startRaw = e.rawY }
          MotionEvent.ACTION_MOVE -> {
            val maxY = screenH() - dp(140)
            params.y = (startY + (e.rawY - startRaw)).toInt().coerceIn(0, maxY)
            root?.let { try { wm.updateViewLayout(it, params) } catch (_: Exception) {} }
          }
          MotionEvent.ACTION_UP -> prefs.edit().putInt("y", params.y).apply()
        }
        return true
      }
    })

    val alert = activeAlert()
    if (alert != null) {
      val onAcc = if (dark) Color.parseColor("#1A1205") else Color.WHITE
      val mins = ((alert.at - System.currentTimeMillis() + 59_999) / 60_000).coerceAtLeast(0L)
      val box = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(10), dp(8), dp(10), dp(8))
        background = GradientDrawable().apply {
          cornerRadius = dp(12).toFloat()
          setColor(p.accent)
        }
      }
      box.addView(label("Reminder: ${alert.title}", 14f, onAcc, true))
      box.addView(label(if (mins <= 0L) "Starting now" else "Starts in $mins min", 11f, onAcc))
      val btnRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(0, dp(6), 0, 0)
      }
      fun pill(t: String, onClick: () -> Unit): TextView = label(t, 12f, p.accent, true).apply {
        setPadding(dp(12), dp(6), dp(12), dp(6))
        background = GradientDrawable().apply {
          cornerRadius = dp(10).toFloat()
          setColor(onAcc)
        }
        setOnClickListener { onClick() }
      }
      btnRow.addView(pill("Snooze 5 min") {
        Reminders.snooze(this@OverlayService, alert.id, alert.title, alert.at)
      })
      btnRow.addView(
        pill("Done") { Store.markDone(this@OverlayService, alert.id) },
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.WRAP_CONTENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginStart = dp(8) }
      )
      box.addView(btnRow)
      card.addView(
        box,
        LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = dp(6) }
      )
    }

    if (tasks.isEmpty()) {
      card.addView(label("No tasks. Add one below.", 12f, p.muted).apply {
        setPadding(dp(2), dp(4), dp(2), dp(6))
      })
    }

    val shown = tasks.take(5)
    shown.forEachIndexed { idx, t ->
      val row = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(2), dp(5), dp(2), dp(5))
        setOnClickListener { Store.markDone(this@OverlayService, t.id) }
      }
      row.addView(label("${idx + 1}.  ${t.title}", 14f, p.text))
      if (t.slot != "Anytime") row.addView(label("      ${t.slot.uppercase()}", 9f, p.accent))
      card.addView(row)
    }
    if (tasks.size > shown.size) {
      card.addView(label("+ ${tasks.size - shown.size} more", 12f, p.muted))
    }

    if (adding) {
      val field = EditText(this).apply {
        hint = "Add a task..."
        setHintTextColor(p.muted)
        setTextColor(p.text)
        textSize = 14f
        setSingleLine(true)
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
        imeOptions = EditorInfo.IME_ACTION_DONE
        setText(draft)
        setSelection(draft.length)
        setPadding(dp(10), dp(8), dp(10), dp(8))
        background = GradientDrawable().apply {
          cornerRadius = dp(10).toFloat()
          setStroke(dp(1), p.stroke)
          setColor(Color.TRANSPARENT)
        }
        addTextChangedListener(object : TextWatcher {
          override fun afterTextChanged(s: Editable?) { draft = s?.toString() ?: "" }
          override fun beforeTextChanged(s: CharSequence?, st: Int, c: Int, a: Int) {}
          override fun onTextChanged(s: CharSequence?, st: Int, b: Int, c: Int) {}
        })
        setOnEditorActionListener { _, actionId, _ ->
          if (actionId == EditorInfo.IME_ACTION_DONE) {
            quickAdd()
            true
          } else false
        }
      }
      input = field

      val addBtn = label("Add", 14f, Color.WHITE, true).apply {
        gravity = Gravity.CENTER
        setPadding(dp(14), dp(8), dp(14), dp(8))
        background = GradientDrawable().apply {
          cornerRadius = dp(10).toFloat()
          setColor(p.accent)
        }
        setOnClickListener { quickAdd() }
      }

      val addRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      addRow.addView(field, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
      addRow.addView(
        addBtn,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.WRAP_CONTENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginStart = dp(8) }
      )
      card.addView(
        addRow,
        LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(6) }
      )
    }
    return card
  }
}
