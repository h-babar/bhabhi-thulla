import {create} from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {Text,Pressable,View} from "react-native";

const languages=["English","اردو","हिन्दी","ਪੰਜਾਬੀ"];
const words:Record<string,string[]>={
Home:["گھر","होम","ਘਰ"],Play:["کھیلیں","खेलें","ਖੇਡੋ"],Friends:["دوست","दोस्त","ਦੋਸਤ"],Events:["مقابلے","इवेंट","ਮੁਕਾਬਲੇ"],Profile:["پروفائل","प्रोफ़ाइल","ਪ੍ਰੋਫਾਈਲ"],
Settings:["ترتیبات","सेटिंग्स","ਸੈਟਿੰਗਾਂ"],Language:["زبان","भाषा","ਭਾਸ਼ਾ"],
"Choose your table":["میز چنیں","मेज़ चुनें","ਮੇਜ਼ ਚੁਣੋ"],"Your table":["آپ کی میز","आपकी मेज़","ਤੁਹਾਡੀ ਮੇਜ਼"],
"Royal Collection":["شاہی مجموعہ","शाही संग्रह","ਸ਼ਾਹੀ ਸੰਗ੍ਰਹਿ"],
"Daily challenges":["روزانہ کے چیلنج","दैनिक चुनौतियाँ","ਰੋਜ਼ਾਨਾ ਚੁਣੌਤੀਆਂ"],
Shop:["دکان","दुकान","ਦੁਕਾਨ"],Owned:["ملکیت","मेरी चीज़ें","ਮੇਰੀਆਂ ਚੀਜ਼ਾਂ"],Claim:["وصول کریں","लें","ਲਵੋ"],Claimed:["وصول ہوا","मिल गया","ਮਿਲ ਗਿਆ"],
"Finish a ranked game":["ایک رینک میچ مکمل کریں","एक रैंक मैच पूरा करें","ਇੱਕ ਰੈਂਕ ਮੈਚ ਪੂਰਾ ਕਰੋ"],
"Finish ranked games":["رینک میچ مکمل کریں","रैंक मैच पूरे करें","ਰੈਂਕ ਮੈਚ ਪੂਰੇ ਕਰੋ"],
"Win a ranked game":["ایک رینک میچ جیتیں","एक रैंक मैच जीतें","ਇੱਕ ਰੈਂਕ ਮੈਚ ਜਿੱਤੋ"],
"Gain rating in a game":["ریٹنگ بڑھائیں","रेटिंग बढ़ाएँ","ਰੇਟਿੰਗ ਵਧਾਓ"],
"Daily treasure":["روزانہ کا خزانہ","दैनिक खज़ाना","ਰੋਜ਼ ਦਾ ਖ਼ਜ਼ਾਨਾ"],
Buy:["خریدیں","खरीदें","ਖਰੀਦੋ"],Equip:["لگائیں","लगाएँ","ਲਗਾਓ"],Remove:["ہٹائیں","हटाएँ","ਹਟਾਓ"],
Groups:["گروپ","समूह","ਗਰੁੱਪ"],"New group":["نیا گروپ","नया समूह","ਨਵਾਂ ਗਰੁੱਪ"],Invite:["دعوت دیں","बुलाएँ","ਸੱਦੋ"],
Accept:["قبول کریں","स्वीकारें","ਸਵੀਕਾਰੋ"],Decline:["انکار","अस्वीकार","ਇਨਕਾਰ"],Leave:["چھوڑیں","छोड़ें","ਛੱਡੋ"],Cancel:["منسوخ","रद्द करें","ਰੱਦ ਕਰੋ"],
"Play online":["آن لائن کھیلیں","ऑनलाइन खेलें","ਆਨਲਾਈਨ ਖੇਡੋ"],"Play offline":["آف لائن کھیلیں","ऑफ़लाइन खेलें","ਆਫਲਾਈਨ ਖੇਡੋ"],
"Your turn":["آپ کی باری","आपकी बारी","ਤੁਹਾਡੀ ਵਾਰੀ"],"Take control":["کنٹرول لیں","नियंत्रण लें","ਕੰਟਰੋਲ ਲਵੋ"],
"Leave table":["میز چھوڑیں","मेज़ छोड़ें","ਮੇਜ਼ ਛੱਡੋ"],Rules:["قواعد","नियम","ਨਿਯਮ"],Rankings:["درجہ بندی","रैंकिंग","ਦਰਜਾਬੰਦੀ"],
"Play again":["دوبارہ کھیلیں","फिर खेलें","ਫਿਰ ਖੇਡੋ"],"Sign in with Google":["گوگل سے سائن ان کریں","Google से साइन इन करें","Google ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ"],
"Card back":["کارڈ کی پشت","कार्ड की पीठ","ਪੱਤੇ ਦੀ ਪਿੱਠ"],"Card light":["کارڈ کی روشنی","कार्ड की रोशनी","ਪੱਤੇ ਦੀ ਰੌਸ਼ਨੀ"],Reactions:["ردعمل","प्रतिक्रियाएँ","ਪ੍ਰਤੀਕਿਰਿਆਵਾਂ"],
"Invite group":["گروپ کو بلائیں","समूह को बुलाएँ","ਗਰੁੱਪ ਸੱਦੋ"],Refresh:["تازہ کریں","रीफ़्रेश","ਤਾਜ਼ਾ ਕਰੋ"]
};
const language=create<{index:number}>(()=>({index:0}));
const key="royal.language.v1";
let selected=false;
void AsyncStorage.getItem(key).then(v=>{if(!selected && languages[Number(v)])language.setState({index:Number(v)});}).catch(()=>{});
export function useT(){
 const index=language(s=>s.index);
 return (label:string)=>words[label]?.[index-1]??label;
}
export function LanguagePicker(){
 const t=useT(),index=language(s=>s.index);
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:9,alignItems:"center",paddingVertical:10}}>
 <Text style={{color:"#ffe1a4",fontWeight:"800"}}>{t("Language")}</Text>
 {languages.map((name,i)=><Pressable key={name} accessibilityRole="radio" accessibilityState={{checked:index===i}} onPress={()=>{selected=true;language.setState({index:i});void AsyncStorage.setItem(key,String(i)).catch(()=>{});}} style={{padding:12,borderRadius:14,backgroundColor:i===index?"#ffd583":"#183647"}}><Text style={{color:i===index?"#122536":"white"}}>{name}</Text></Pressable>)}
 </View>;
}
