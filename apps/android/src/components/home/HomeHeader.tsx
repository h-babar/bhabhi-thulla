import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type DimensionValue, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { colors, radius, touchTarget } from "@/theme/tokens";

interface HomeHeaderProps {
  compact: boolean;
  portrait?: boolean;
  name: string;
  rank: string;
  level: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  coins: number;
  avatarUrl?: string;
  avatarId?: string;
  guest: boolean;
  socialBadge: number;
  notificationBadge: number;
  onProfile: () => void;
  onSaveProgress: () => void;
  onSocial: () => void;
  onNotifications: () => void;
  onSettings: () => void;
}

export function HomeHeader(props: HomeHeaderProps) {
  const progress = `${Math.max(4, Math.min(100, props.currentLevelXp / props.nextLevelXp * 100))}%` as DimensionValue;
  return (
    <View style={[styles.root, props.compact && styles.rootCompact]}>
      <View style={[styles.brand, props.compact && styles.brandCompact, props.portrait && styles.brandPortrait]}>
        <Image accessibilityIgnoresInvertColors resizeMode="cover" source={require("../../../assets/bt-premium-logo.png")} style={[styles.logo, props.compact && styles.logoCompact]} />
        {!props.portrait && <View>
          <Text numberOfLines={1} style={[styles.brandName, props.compact && styles.brandNameCompact]}>BHABHI THULLA</Text>
          {!props.compact && <Text style={styles.arena}>ONLINE CARD ARENA</Text>}
        </View>}
      </View>

      <Pressable accessibilityLabel="Open Profile" onPress={props.onProfile} style={({ pressed }) => [styles.identity, props.compact && styles.identityCompact, props.portrait && styles.identityPortrait, pressed && styles.pressed]}>
        <PlayerAvatar name={props.name} url={props.avatarUrl} avatarId={props.avatarId} size={props.compact ? 34 : 48} online />
        <View style={styles.identityCopy}>
          <Text numberOfLines={1} style={[styles.playerName, props.compact && styles.playerNameCompact]}>{props.name}</Text>
          <Text numberOfLines={1} style={styles.rank}>{props.guest ? "GUEST PLAYER" : `${props.rank.toUpperCase()} · LEVEL ${props.level}`}</Text>
          {!props.compact && (
            <View style={styles.xpRow}>
              <View style={styles.xpTrack}><View style={[styles.xpFill, { width: progress }]} /></View>
              <Text style={styles.xpText}>{props.guest ? "Saved on this device" : `${props.xp.toLocaleString()} XP`}</Text>
            </View>
          )}
        </View>
      </Pressable>

      <View style={[styles.actions, props.portrait && styles.actionsPortrait]}>
        {props.guest && !props.compact && (
          <Pressable accessibilityLabel="Save Progress" onPress={props.onSaveProgress} style={styles.saveProgress}>
            <Text style={styles.saveProgressText}>SAVE PROGRESS</Text>
          </Pressable>
        )}
        <View accessibilityLabel={`${props.coins} coins`} style={[styles.coinChip, props.compact && styles.coinChipCompact]}>
          <MaterialCommunityIcons name="circle-multiple" size={props.compact ? 18 : 21} color={colors.goldBright} />
          <Text style={styles.coinText}>{props.coins.toLocaleString()}</Text>
        </View>
        {!props.compact && <HeaderIcon accessibilityLabel="Open Friends" badge={props.socialBadge} icon="account-group" onPress={props.onSocial} />}
        {!props.compact && <HeaderIcon accessibilityLabel="Open Notifications" badge={props.notificationBadge} icon="bell" onPress={props.onNotifications} />}
        <HeaderIcon accessibilityLabel="Open Settings" icon="cog" compact={props.compact} onPress={props.onSettings} />
      </View>
    </View>
  );
}

function HeaderIcon({ accessibilityLabel, icon, badge = 0, compact = false, onPress }: { accessibilityLabel: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; badge?: number; compact?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [styles.iconButton, compact && styles.iconButtonCompact, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={compact ? 20 : 23} color={colors.ivory} />
      {badge > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: 86, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(232,196,90,0.24)", backgroundColor: "rgba(1,5,4,0.92)", zIndex: 20 },
  rootCompact: { minHeight: 55, paddingHorizontal: 8 },
  brand: { width: "29%", flexDirection: "row", alignItems: "center", gap: 11 },
  brandCompact: { width: "27%", gap: 7 },
  brandPortrait: { width: 45 },
  logo: { width: 58, height: 58, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.goldBright },
  logoCompact: { width: 38, height: 38, borderRadius: 8 },
  brandName: { color: colors.goldBright, fontFamily: "serif", fontSize: 22, fontWeight: "900" },
  brandNameCompact: { fontSize: 13 },
  arena: { color: colors.emerald, fontSize: 8, fontWeight: "900", letterSpacing: 2.4, marginTop: 3 },
  identity: { flex: 1, minWidth: 250, maxWidth: 560, height: 69, borderRadius: radius.lg, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "rgba(4,15,12,0.78)", borderWidth: 1, borderColor: "rgba(232,196,90,0.15)" },
  identityCompact: { minWidth: 190, height: 46, borderRadius: 15, paddingHorizontal: 6, gap: 7 },
  identityPortrait: { minWidth: 0 },
  identityCopy: { flex: 1 },
  playerName: { color: colors.ivory, fontSize: 18, lineHeight: 21, fontWeight: "900" },
  playerNameCompact: { fontSize: 12, lineHeight: 14 },
  rank: { color: colors.goldBright, fontSize: 8, fontWeight: "900", letterSpacing: 0.7 },
  xpRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 5 },
  xpTrack: { flex: 1, height: 7, borderRadius: 4, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.09)" },
  xpFill: { height: "100%", borderRadius: 4, backgroundColor: colors.gold },
  xpText: { color: colors.ivoryMuted, fontSize: 8, fontWeight: "800" },
  actions: { width: "31%", minWidth: 230, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  actionsPortrait: { width: "auto", minWidth: 0, gap: 4 },
  saveProgress: { height: 38, borderRadius: 19, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.emerald, alignItems: "center", justifyContent: "center" },
  saveProgressText: { color: colors.emerald, fontSize: 8, fontWeight: "900" },
  coinChip: { minWidth: 100, height: touchTarget, borderRadius: 24, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "rgba(5,12,9,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.25)" },
  coinChipCompact: { minWidth: 70, height: 40, paddingHorizontal: 8 },
  coinText: { color: colors.ivory, fontSize: 12, fontWeight: "900" },
  iconButton: { width: touchTarget, height: touchTarget, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(5,12,9,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  iconButtonCompact: { width: 40, height: 40, borderRadius: 20 },
  badge: { position: "absolute", right: -2, top: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 3, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger, borderWidth: 1, borderColor: colors.ink },
  badgeText: { color: colors.ivory, fontSize: 7, fontWeight: "900" },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] }
});
