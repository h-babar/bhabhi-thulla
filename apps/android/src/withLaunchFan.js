const {withAndroidStyles,withDangerousMod,withMainActivity}=require("expo/config-plugins");
const path=require("node:path");
const fs=require("node:fs");
module.exports=function withLaunchFan(config){
  config=withAndroidStyles(config,mod=>{
    const theme=mod.modResults.resources.style.find(s=>s.$.name==="Theme.App.SplashScreen");
    const icon=theme?.item?.find(i=>i.$.name==="windowSplashScreenAnimatedIcon");
    if(icon) icon._="@drawable/bt_launch_fan";
    return mod;
  });
  config=withMainActivity(config,mod=>{
    const src=mod.modResults.contents;
    if(!src.includes("R.drawable.royal_night")){
      if(!src.includes("super.onCreate(null)"))throw Error("Missing Android launch hook");
      mod.modResults.contents=src.replace("super.onCreate(null)","super.onCreate(null)\n"+fs.readFileSync(path.join(__dirname,"nativeLaunch.kt.txt"),"utf8"));
    }
    return mod;
  });
  return withDangerousMod(config,["android",async mod=>{
    const dir=path.join(mod.modRequest.platformProjectRoot,"app/src/main/res/drawable");
    fs.mkdirSync(dir,{recursive:true});
    fs.copyFileSync(path.join(__dirname,"launchFan.xml"),path.join(dir,"bt_launch_fan.xml"));
    const art=path.join(dir,"../drawable-nodpi");
    fs.mkdirSync(art,{recursive:true});
    fs.copyFileSync(path.join(__dirname,"../assets/royal-night.png"),path.join(art,"royal_night.png"));
    return mod;
  }]);
};
