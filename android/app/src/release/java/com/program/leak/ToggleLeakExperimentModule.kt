package com.program.leak

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class CatalogToggleLeakBridgeModule(
  reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "CatalogToggleLeakBridge"

  @ReactMethod
  fun watchAndLeakOnToggle(reason: String) = Unit

  @ReactMethod
  fun clearRetained() = Unit
}