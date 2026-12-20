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
      consent.requestConsentInfoUpdate(activity,ConsentRequestParameters.Builder().build(),{
        if(privacy){
          if(consent.privacyOptionsRequirementStatus==ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED)
            UserMessagingPlatform.showPrivacyOptionsForm(activity){finish(if(it==null)"updated" else "unavailable")}
          else finish("optional")
        }else UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity){err->
          if(err!=null)finish("consent") else load()
        }
      },{finish("consent")})
    }
  }
}
