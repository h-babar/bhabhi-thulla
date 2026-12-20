package com.hamzababar.bhabhithulla

import android.content.MutableContextWrapper
import android.os.CancellationSignal
import android.util.Base64
import androidx.core.content.ContextCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import java.security.SecureRandom
import org.json.JSONObject

/** Google owns the account picker; Firebase verifies its signed ID token. */
class GoogleAuthModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var pending: Promise? = null
  private var cancellation: CancellationSignal? = null

  override fun getName() = "BhabhiGoogleAuth"

  @ReactMethod
  fun signIn(webClientId: String, promise: Promise) {
    context.runOnUiQueueThread {
      val activity = context.currentActivity
      if (activity == null || activity.isFinishing) {
        promise.reject("GOOGLE_NO_ACTIVITY", "Open the game before signing in.")
        return@runOnUiQueueThread
      }
      if (pending != null) {
        promise.reject("GOOGLE_BUSY", "Google sign-in is already open.")
        return@runOnUiQueueThread
      }
      if (!webClientId.endsWith(".apps.googleusercontent.com")) {
        promise.reject("GOOGLE_CONFIG", "Google sign-in is not configured for this build.")
        return@runOnUiQueueThread
      }
      val random = ByteArray(32).also { SecureRandom().nextBytes(it) }
      val nonce = Base64.encodeToString(random, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
      val option = GetSignInWithGoogleOption.Builder(webClientId).setNonce(nonce).build()
      val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
      val signal = CancellationSignal()
      pending = promise
      cancellation = signal
      try {
        CredentialManager.create(context).getCredentialAsync(
          MutableContextWrapper(activity), request, signal, ContextCompat.getMainExecutor(context),
          object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
            override fun onResult(result: GetCredentialResponse) {
              if (pending !== promise) return
              try {
                val credential = result.credential
                if (credential !is CustomCredential ||
                    credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                  throw IllegalStateException("Google did not return a sign-in credential.")
                }
                val token = GoogleIdTokenCredential.createFrom(credential.data).idToken
                val payload = token.split('.').getOrNull(1) ?: throw IllegalStateException("Invalid Google response.")
                val claims = JSONObject(String(Base64.decode(payload, Base64.URL_SAFE or Base64.NO_WRAP), Charsets.UTF_8))
                if (claims.optString("nonce") != nonce || claims.optString("aud") != webClientId) {
                  throw IllegalStateException("Google sign-in could not verify this request. Try again.")
                }
                pending = null
                cancellation = null
                promise.resolve(token)
              } catch (error: Exception) {
                finishError(promise, "GOOGLE_INVALID_RESPONSE", "Google sign-in could not verify this request. Try again.")
              }
            }

            override fun onError(error: GetCredentialException) {
              val code = when (error) {
                is GetCredentialCancellationException -> "GOOGLE_CANCELLED"
                is NoCredentialException -> "GOOGLE_NO_ACCOUNT"
                else -> "GOOGLE_UNAVAILABLE"
              }
              val message = when (code) {
                "GOOGLE_CANCELLED" -> "Google sign-in was cancelled."
                "GOOGLE_NO_ACCOUNT" -> "Add a Google account to your phone, then try again."
                else -> "Google sign-in is unavailable. Check your connection and Google Play services, then try again."
              }
              finishError(promise, code, message)
            }
          }
        )
      } catch (error: Exception) {
        finishError(promise, "GOOGLE_UNAVAILABLE", "Google sign-in could not open. Try again.")
      }
    }
  }

  private fun finishError(promise: Promise, code: String, message: String) {
    if (pending !== promise) return
    pending = null
    cancellation = null
    promise.reject(code, message)
  }

  override fun invalidate() {
    cancellation?.cancel()
    pending?.reject("GOOGLE_CANCELLED", "Google sign-in was cancelled.")
    pending = null
    cancellation = null
    super.invalidate()
  }
}
