import {useNativeAuthStore} from "./authStore";
import {useAppearanceStore} from "./appearanceStore";
import {DEFAULT_ATMOSPHERE,getTableAtmosphere} from "@/theme/tableAtmosphere";

export function useTableAccess(){
  const member=useNativeAuthStore(s=>s.status==="registered" && !!s.profile && !!s.authToken);
  const table=useAppearanceStore(s=>getTableAtmosphere(s.atmosphereId));
  return {member,id:table.membersOnly && !member ? DEFAULT_ATMOSPHERE : table.id};
}
