package com.program.leak

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import leakcanary.AppWatcher

object ToggleLeakRetainer {
  private val retained = mutableListOf<Any>()

  fun retain(watched: Any) {
    retained.add(watched)
  }

  fun clear() {
    retained.clear()
  }
}

class CatalogToggleLeakBridgeModule(
  reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "CatalogToggleLeakBridge"

  @ReactMethod
  fun watchAndLeakOnToggle(reason: String) {
    val watchedObject = Any()
    AppWatcher.objectWatcher.expectWeaklyReachable(
      watchedObject,
      "Catalog toggle leak experiment: $reason",
    )
    ToggleLeakRetainer.retain(watchedObject)
  }

  @ReactMethod
  fun clearRetained() {
    ToggleLeakRetainer.clear()
  }
}