package app.pythonia.mobile

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    if (BuildConfig.DEBUG) {
      // Debug builds only: allow CI emulator smoke tests to drive the WebView
      // through Chrome DevTools (CDP). Release builds keep debugging disabled.
      WebView.setWebContentsDebuggingEnabled(true)
    }
    super.onCreate(savedInstanceState)
  }
}
