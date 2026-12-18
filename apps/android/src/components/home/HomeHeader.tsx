import {useRouter} from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";

interface HomeHeaderProps {
  compact: boolean; portrait?: boolean; name: string; rank: string; level: number; xp: number;
  currentLevelXp: number; nextLevelXp: number; coins: number; avatarUrl?: string; avatarId?: string;
  guest: boolean; socialBadge: number; notificationBadge: number;
  onProfile: () => void; onSaveProgress: () => void; onSocial: () => void;
  onNotifications: () => void; onSettings: () => void;
}
export function HomeHeader(props: HomeHeaderProps) {
  const router=useRouter();
  return <View style={[styles.root, props.compact && styles.compact]}>
    <LinearGradient pointerEvents="none" colors={["#10383C", "#102C37", "#081A27"]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={styles.headerLight} />
    <Pressable accessibilityRole="button" accessibilityLabel="Open Profile" onPress={props.onProfile} style={({ pressed }) => [styles.identity, pressed && styles.pressed]}>
      <PlayerAvatar name={props.name} url={props.avatarUrl} avatarId={props.avatarId} size={props.compact ? 42 : 54} />
      <View style={styles.identityCopy}><View style={styles.rankLine}><Text numberOfLines={1} style={styles.rank}>{props.rank}</Text><Text style={styles.level}>LV {props.level}</Text></View><Text numberOfLines={1} style={[styles.name, props.compact && styles.nameCompact]}>{props.name}</Text>
        <View accessibilityLabel={props.currentLevelXp + " of " + props.nextLevelXp + " XP"} style={{marginTop:3,width:88,height:3,borderRadius:2,backgroundColor:"#061923",overflow:"hidden"}}>
          <LinearGradient colors={["#4CD9B8","#FFF0A6"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{height:3,width:Math.max(0,Math.min(88,88*props.currentLevelXp/Math.max(1,props.nextLevelXp)))}}/>
        </View></View>
    </Pressable>
    <View style={styles.actions}>
      {props.guest && !props.compact && <Pressable accessibilityRole="button" onPress={props.onSaveProgress} style={styles.save}><MaterialCommunityIcons name="cloud-check-outline" size={17} color="#E8C589" /><Text style={styles.saveText}>Save progress</Text></Pressable>}
      <Pressable accessibilityRole="button" onPress={()=>router.push("/wallet" as never)} accessibilityLabel={`${props.coins} coins, open wallet`} style={styles.balance}><LinearGradient colors={["#706044", "#3E4F53"]} style={StyleSheet.absoluteFill} /><View style={styles.coin}><MaterialCommunityIcons name="cards-spade" size={12} color="#3B2B16" /></View><Text style={styles.balanceText}>{props.coins.toLocaleString()}</Text></Pressable>
      {!props.portrait && <HeaderIcon label="Open invitations" icon="bell-outline" badge={props.notificationBadge} onPress={props.onNotifications} />}
      <HeaderIcon label="Open settings" icon="cog-outline" onPress={props.onSettings} />
    </View>
  </View>;
}
function HeaderIcon({ label, icon, badge = 0, onPress }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; badge?: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.icon, pressed && styles.pressed]}><LinearGradient pointerEvents="none" colors={["#21525A", "#102F3E"]} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} /><View pointerEvents="none" style={styles.iconHighlight} /><MaterialCommunityIcons name={icon} size={21} color="#E5FAF7" />{badge > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text></View>}</Pressable>;
}
const styles = StyleSheet.create({
  root: { minHeight: 88, paddingHorizontal: 30, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 18, backgroundColor: "#205263", borderBottomWidth: 1, borderBottomColor: "#80B7B2", overflow: "hidden" }, compact: { minHeight: 56, paddingHorizontal: 17 },
  headerLight: { position: "absolute", top: 0, left: 0, right: 0, height: 1, backgroundColor: "rgba(195,255,238,0.46)" },
  iconHighlight: { position: "absolute", top: 2, left: 8, right: 8, height: 1, backgroundColor: "#B8E8E2", opacity: 0.75 },
  identity: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 11 }, identityCopy: { flex: 1, minWidth: 0 }, rankLine: { flexDirection: "row", alignItems: "center", gap: 7 }, rank: { color: "#FFE1A4", fontSize: 9, letterSpacing: 1.6, fontWeight: "800", textTransform: "uppercase" }, level: { color: "#C3E5E8", fontSize: 9, fontWeight: "600" },
  name: { color: "#FFF7E7", fontSize: 23, fontWeight: "800", marginTop: 3, letterSpacing: -0.3 }, nameCompact: { fontSize: 17, marginTop: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 9 }, balance: { minHeight: 40, paddingHorizontal: 13, borderRadius: 9, overflow: "hidden", flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#625B3B" }, coin: { width: 23, height: 23, borderRadius: 12, backgroundColor: "#E8C589", borderWidth: 2, borderColor: "#BD9659", alignItems: "center", justifyContent: "center" }, balanceText: { color: "#F4DEC0", fontWeight: "700", fontSize: 13 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: "#24566D", borderWidth: 1, borderBottomWidth: 3, borderColor: "#7CBBBF", borderBottomColor: "#143E51" }, badge: { position: "absolute", top: 0, right: 0, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "#C36267" }, badgeText: { fontSize: 9, color: "#fff", fontWeight: "800" }, save: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, minHeight: 44 }, saveText: { fontSize: 12, color: "#FFE1A4", fontWeight: "600" }, pressed: { opacity: 0.9, transform: [{ translateY: 1 }] }
});
