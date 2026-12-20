import {create} from "zustand";
import {createJSONStorage,persist} from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const useCardAccess=create<{large:boolean;contrast:boolean;colors:boolean}>()(
 persist<{large:boolean;contrast:boolean;colors:boolean}>(()=>({large:false,contrast:false,colors:false}),{name:"table.readability.v1",storage:createJSONStorage(()=>AsyncStorage)})
);
