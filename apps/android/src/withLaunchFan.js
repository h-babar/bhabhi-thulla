const {withAndroidStyles,withDangerousMod}=require("expo/config-plugins");
const path=require("node:path");
const fs=require("node:fs");
module.exports=function withLaunchFan(config){
  config=withAndroidStyles(config,mod=>{
    const theme=mod.modResults.resources.style.find(s=>s.$.name==="Theme.App.SplashScreen");
    const icon=theme?.item?.find(i=>i.$.name==="windowSplashScreenAnimatedIcon");
    if(icon) icon._="@drawable/bt_launch_fan";
    return mod;
  });
  return withDangerousMod(config,["android",async mod=>{
    const dir=path.join(mod.modRequest.platformProjectRoot,"app/src/main/res/drawable");
    fs.mkdirSync(dir,{recursive:true});
    fs.copyFileSync(path.join(__dirname,"launchFan.xml"),path.join(dir,"bt_launch_fan.xml"));
    return mod;
  }]);
};
