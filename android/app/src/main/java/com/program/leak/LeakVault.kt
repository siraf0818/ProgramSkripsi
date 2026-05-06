package com.program.leak

import android.app.Activity

object LeakVault {
  private val retainedReferences = mutableListOf<Any>()

  fun retainActivity(activity: Activity) {
    retainedReferences.add(activity)
  }

  fun retainPayload(payload: Any) {
    retainedReferences.add(payload)
  }

  fun clear() {
    retainedReferences.clear()
  }

  fun retainedCount(): Int = retainedReferences.size
}