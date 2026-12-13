import AsyncStorage from "@react-native-async-storage/async-storage";
import {create} from "zustand";
import {createJSONStorage,persist} from "zustand/middleware";

export const useVoiceOptions=create(persist(()=>({
  noiseSuppression:true,echoCancellation:true,autoGainControl:true,pushToTalk:false,sensitivity:0.16
}),{name:"table-voice-v1",storage:createJSONStorage(()=>AsyncStorage)}));
