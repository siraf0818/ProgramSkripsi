package com.program.leak

import android.app.Activity
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap

class NativeLeakControllerModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private var leakBurstCounter = 0

  override fun getName(): String = "NativeLeakController"

  @ReactMethod
  fun startLeakMode() {
    val activity: Activity? = currentActivity
    if (activity != null) {
      LeakVault.retainActivity(activity)
    }

    leakBurstCounter += 1
    LeakVault.retainPayload(createPayload(leakBurstCounter))
  }

  @ReactMethod
  fun leakActivityAndFinish() {
    val activity: Activity? = currentActivity
    if (activity != null) {
      LeakVault.retainActivity(activity)
      reactContext.runOnUiQueueThread {
        activity.finish()
      }
    }
  }

  @ReactMethod
  fun addLeakBurst() {
    leakBurstCounter += 1
    LeakVault.retainPayload(createPayload(leakBurstCounter))
  }

  @ReactMethod
  fun stopLeakMode() {
    LeakVault.clear()
  }

  @ReactMethod
  fun getLeakStats(callback: com.facebook.react.bridge.Callback) {
    val stats: WritableMap = Arguments.createMap().apply {
      putInt("retainedCount", LeakVault.retainedCount())
      putInt("burstCount", leakBurstCounter)
    }
    callback.invoke(stats)
  }

  private fun createPayload(burstId: Int): ArrayList<String> {
    val payload = ArrayList<String>(500)
    repeat(500) { index ->
      payload.add("native-leak-$burstId-$index-${"x".repeat(2048)}")
    }
    return payload
  }
}