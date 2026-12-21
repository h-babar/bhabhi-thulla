package com.hamzababar.bhabhithulla

import com.facebook.react.bridge.*
import com.google.android.gms.ads.*
import com.google.android.gms.ads.rewarded.*
import com.google.android.ump.*

class RoyalAdsModule(private val context:ReactApplicationContext):ReactContextBaseJavaModule(context) {
  override fun getName() = "RoyalAds"
  private var busy = false

  @ReactMethod
  fun open(ticket:String,unit:String,privacy:Boolean,promise:Promise) {
    UiThreadUtil.runOnUiThread {
      val activity = context.currentActivity
      if (busy || activity == null || activity.isFinishing || activity.isDestroyed) {
        promise.resolve("unavailable")
        return@runOnUiThread
      }
      busy=true
      var done=false
      fun finish(status:String) {
        if(done)return
        done=true
        busy=false
        promise.resolve(status)
      }
      fun visible() = !activity.isFinishing && !activity.isDestroyed &&
        activity===context.currentActivity && activity.hasWindowFocus()
      val consent=UserMessagingPlatform.getConsentInformation(activity)
      fun load() {
        if (!consent.canRequestAds()) {finish("consent");return}
        val id=if(BuildConfig.DEBUG) "ca-app-pub-3940256099942544/5224354917"
               else "ca-app-pub-4721828189587788/"+unit
        Thread {
          try {
            MobileAds.initialize(context) {
              activity.runOnUiThread {
                if(!visible())finish("closed")
                else RewardedAd.load(activity,id,AdRequest.Builder().build(),object:RewardedAdLoadCallback(){
                  override fun onAdFailedToLoad(error:LoadAdError){finish("unavailable")}
                  override fun onAdLoaded(ad:RewardedAd){
                    if(!visible()){finish("closed");return}
                    var earned=false
                    ad.setServerSideVerificationOptions(ServerSideVerificationOptions.Builder().setCustomData(ticket).build())
                    ad.fullScreenContentCallback=object:FullScreenContentCallback(){
                      override fun onAdFailedToShowFullScreenContent(error:AdError){finish("unavailable")}
                      override fun onAdDismissedFullScreenContent(){finish(if(earned)"earned" else "closed")}
                    }
                    ad.show(activity){earned=true}
                  }
                })
              }
            }
          }catch(e:Exception){activity.runOnUiThread{finish("unavailable")}}
        }.start()
      }
      fun consentFailure(stage:String,error:FormError) {
        val kind=when(error.errorCode){
          FormError.ErrorCode.INTERNET_ERROR -> "network"
          FormError.ErrorCode.TIME_OUT -> "timeout"
          FormError.ErrorCode.INVALID_OPERATION -> "configuration"
          else -> "internal"
        }
        android.util.Log.w("RoyalAds","UMP stage=$stage error=$kind")
        // UMP can still authorize an ad using a prior decision. Never open ads from Settings.
        if(!privacy && consent.canRequestAds())load() else finish("consent_"+kind)
      }
      consent.requestConsentInfoUpdate(activity,ConsentRequestParameters.Builder().build(),{
        if(privacy){
          if(consent.privacyOptionsRequirementStatus==ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED)
            UserMessagingPlatform.showPrivacyOptionsForm(activity){if(it==null)finish("updated") else consentFailure("options",it)}
          else finish("optional")
        }else UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity){err->
          if(err!=null)consentFailure("form",err) else load()
        }
      },{consentFailure("update",it)})
    }
  }
}
