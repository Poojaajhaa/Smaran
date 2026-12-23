package expo.modules.mymodule

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.TextView

class VoiceActivity : Activity() {
  private var recognizer: SpeechRecognizer? = null
  private lateinit var status: TextView

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    status = TextView(this).apply {
      text = "Listening..."
      textSize = 17f
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER
      setTypeface(typeface, Typeface.BOLD)
      setPadding(dp(24), dp(20), dp(24), dp(20))
      background = GradientDrawable().apply {
        cornerRadius = dp(20).toFloat()
        setColor(Color.parseColor("#F21C1C24"))
      }
    }
    val rootView = FrameLayout(this).apply {
      setBackgroundColor(Color.parseColor("#80000000"))
      addView(
        status,
        FrameLayout.LayoutParams(
          FrameLayout.LayoutParams.WRAP_CONTENT,
          FrameLayout.LayoutParams.WRAP_CONTENT,
          Gravity.CENTER
        )
      )
      setOnClickListener { finish() }
    }
    setContentView(rootView)

    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
      startListening()
    } else {
      requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 7)
    }
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
      startListening()
    } else {
      finish()
    }
  }

  private fun startListening() {
    if (!SpeechRecognizer.isRecognitionAvailable(this)) {
      finish()
      return
    }
    val r = SpeechRecognizer.createSpeechRecognizer(this)
    recognizer = r
    r.setRecognitionListener(object : RecognitionListener {
      override fun onReadyForSpeech(params: Bundle?) {}
      override fun onBeginningOfSpeech() {}
      override fun onRmsChanged(rmsdB: Float) {}
      override fun onBufferReceived(buffer: ByteArray?) {}
      override fun onEndOfSpeech() {}
      override fun onEvent(eventType: Int, params: Bundle?) {}

      override fun onPartialResults(partialResults: Bundle?) {
        status.text = "Listening..."
      }

      override fun onResults(results: Bundle?) {
        val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
        if (!t.isNullOrBlank()) Store.handleVoice(this@VoiceActivity, t)
        finish()
      }

      override fun onError(error: Int) {
        finish()
      }
    })
    val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN")
      putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    }
    r.startListening(i)
  }

  override fun onDestroy() {
    recognizer?.destroy()
    super.onDestroy()
  }
}
