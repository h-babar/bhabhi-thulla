import {randomBytes,createHash} from "node:crypto";
import {applicationDefault} from "firebase-admin/app";
const challenges=new Map<string,{hash:string;at:number}>();
const pkg="com.hamzababar.bhabhithulla";
export function challenge(uid:string){
 const project=process.env.PLAY_PROJECT_NUMBER;
 if(!project||!/^\d+$/.test(project)||!process.env.GOOGLE_APPLICATION_CREDENTIALS)return;
 const at=Date.now();
 for(const [key,value] of challenges)if(value.at<at-120000)challenges.delete(key);
 const hash=createHash("sha256").update(uid).update(randomBytes(32)).digest("hex");
 challenges.set(uid,{hash,at});return {hash,project};
}
export async function checkPlay(uid:string,proof:unknown){
 const req=challenges.get(uid);
 if(!req||Date.now()-req.at>120000||typeof proof!=="string"||proof.length>30000)return false;
 challenges.delete(uid);
 const access=await applicationDefault().getAccessToken();
 const response=await fetch("https://playintegrity.googleapis.com/v1/"+pkg+":decodeIntegrityToken",{
  method:"POST",signal:AbortSignal.timeout(10000),
  headers:{Authorization:"Bearer "+access.access_token,"Content-Type":"application/json"},
  body:JSON.stringify({integrityToken:proof})
 });
 if(!response.ok)throw Error("Play verification unavailable");
 const data=(await response.json()).tokenPayloadExternal;
 const request=data?.requestDetails;
 return request?.requestPackageName===pkg && request.requestHash===req.hash &&
   Math.abs(Number(request.timestampMillis)-Date.now())<120000 &&
   data.appIntegrity?.appRecognitionVerdict==="PLAY_RECOGNIZED" &&
   data.deviceIntegrity?.deviceRecognitionVerdict?.includes("MEETS_DEVICE_INTEGRITY")===true;
}
