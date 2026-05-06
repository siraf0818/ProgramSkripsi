package com.program

import android.app.Application
import android.util.Log
import com.facebook.flipper.android.AndroidFlipperClient
import com.facebook.flipper.plugins.inspector.DescriptorMapping
import com.facebook.flipper.plugins.inspector.InspectorFlipperPlugin
import com.facebook.flipper.plugins.leakcanary2.FlipperLeakEventListener
import com.facebook.flipper.plugins.leakcanary2.LeakCanary2FlipperPlugin
import com.facebook.flipper.plugins.network.NetworkFlipperPlugin
import leakcanary.LeakCanary

object FlipperInitializer {
  fun init(application: Application) {
    try {
      LeakCanary.config = LeakCanary.config.run {
        copy(eventListeners = eventListeners + FlipperLeakEventListener())
      }

      val flipperClient = AndroidFlipperClient.getInstance(application)
      flipperClient.addPlugin(InspectorFlipperPlugin(application, DescriptorMapping.withDefaults()))
      flipperClient.addPlugin(NetworkFlipperPlugin())
      flipperClient.addPlugin(LeakCanary2FlipperPlugin())
      flipperClient.start()
    } catch (e: Exception) {
      Log.e("Flipper", "Failed to initialize Flipper", e)
    }
  }
}
