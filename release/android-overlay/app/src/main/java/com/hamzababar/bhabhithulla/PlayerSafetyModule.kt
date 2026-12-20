package com.hamzababar.bhabhithulla

import com.facebook.react.bridge.*
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.StandardIntegrityManager

class PlayerSafetyModule(private val ctx: ReactApplicationContext): ReactContextBaseJavaModule(ctx) {
  override fun getName() = "PlayerSafety"
  @ReactMethod fun token(project: String, hash: String, promise: Promise) {
    val number = project.toLongOrNull()
    if (number == null || number <= 0 || hash.length != 64) {
      promise.reject("CONFIG","Invalid integrity request")
      return
    }
    IntegrityManagerFactory.createStandard(ctx).prepareIntegrityToken(
      StandardIntegrityManager.PrepareIntegrityTokenRequest.builder().setCloudProjectNumber(number).build()
    ).addOnSuccessListener { provider ->
      provider.request(StandardIntegrityManager.StandardIntegrityTokenRequest.builder().setRequestHash(hash).build())
        .addOnSuccessListener { response -> promise.resolve(response.token()) }
        .addOnFailureListener { promise.reject("REQUEST","Integrity check unavailable") }
    }.addOnFailureListener { promise.reject("PREPARE","Integrity check unavailable") }
  }
  @ReactMethod fun reports(enabled:Boolean) {
    runCatching {
      val type = Class.forName("com.google.firebase.crashlytics.FirebaseCrashlytics")
      val instance = type.getMethod("getInstance").invoke(null)
      type.getMethod("setCrashlyticsCollectionEnabled", java.lang.Boolean.TYPE).invoke(instance,enabled)
      if (!enabled) type.getMethod("deleteUnsentReports").invoke(instance)
    }
  }
}
