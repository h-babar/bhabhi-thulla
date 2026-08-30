import type { PublicPlayerState } from "@getaway-cards/shared";
import { memo, useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { OpponentHand } from "@/components/game/OpponentHand";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import type { SeatGeometry } from "@/game/seatLayout";
import { colors, radius } from "@/theme/tokens";

interface PlayerSeatProps {
  player: PublicPlayerState;
  seat: SeatGeometry;
  active: boolean;
  compact: boolean;
  crowded: boolean;
  isLocal?: boolean;
  cardBackId?: string;
}

function PlayerSeatComponent({ player, seat, active, compact, crowded, isLocal = false, cardBackId = "classic" }: PlayerSeatProps) {
  const avatarSize = compact ? (isLocal ? 36 : 42) : 60;
  const pulse = useRef(new Animated.Value(0)).current;
  const status = player.connectionState === "disconnected"
    ? "Disconnected"
    : player.controlState === "temporary-bot"
      ? "Bot playing"
      : active
        ? isLocal
          ? "Your turn"
          : "Thinking"
        : "Waiting";

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 760, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 760, useNativeDriver: true })
    ]));
    animation.start();
    return () => animation.stop();
  }, [active, pulse]);

  return (
    <View
      accessibilityLabel={`${player.username}, ${player.handCount} cards, ${status}`}
      style={[
        styles.seat,
        {
          left: `${seat.x}%`,
          top: `${seat.y}%`,
          width: compact ? 108 : 148,
          zIndex: isLocal ? 36 : 20,
          transform: [
            { translateX: compact ? -54 : -74 },
            { translateY: compact ? -28 : -40 }
          ]
        }
      ]}
    >
      <View style={[styles.nameplate, compact && styles.nameplateCompact, active && styles.nameplateActive]}>
        <Text numberOfLines={1} style={[styles.name, compact && styles.nameCompact]}>{player.username}</Text>
        <Text numberOfLines={1} style={[styles.status, compact && styles.statusCompact, active && styles.statusActive]}>{status}</Text>
      </View>
      <View style={[styles.avatarWrap, { width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }]}>
        {active && <Animated.View pointerEvents="none" style={[styles.activeAura, { width: avatarSize + 18, height: avatarSize + 18, borderRadius: (avatarSize + 18) / 2, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.34, 0.88] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.13] }) }] }]} />}
        {active && <View pointerEvents="none" style={styles.activeHalo} />}
        <PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={avatarSize} />
      </View>
      <View style={[styles.countBadge, isLocal && compact && styles.localCountCompact]}>
        <Text style={styles.countText}>{player.handCount}</Text>
      </View>
      {!isLocal && <OpponentHand count={player.handCount} seat={seat} compact={compact} crowded={crowded} cardBackId={cardBackId} />}
    </View>
  );
}

export const PlayerSeat = memo(PlayerSeatComponent);

const styles = StyleSheet.create({
  seat: {
    position: "absolute",
    zIndex: 20,
    alignItems: "center"
  },
  nameplate: {
    minWidth: 90,
    maxWidth: 132,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: "rgba(2, 8, 6, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
    marginBottom: -2,
    zIndex: 3
  },
  nameplateActive: {
    borderColor: colors.gold,
    backgroundColor: "rgba(25, 29, 12, 0.94)"
  },
  nameplateCompact: { minWidth: 72, maxWidth: 96, height: 27, paddingHorizontal: 8 },
  name: {
    color: colors.ivory,
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "900"
  },
  nameCompact: { fontSize: 10, lineHeight: 11 },
  status: {
    color: colors.cyan,
    fontSize: 9,
    lineHeight: 10,
    fontWeight: "800"
  },
  statusCompact: { fontSize: 7, lineHeight: 8 },
  statusActive: { color: colors.goldBright },
  avatarWrap: { alignItems: "center", justifyContent: "center", zIndex: 2 },
  activeAura: { position: "absolute", borderWidth: 3, borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.12)" },
  activeHalo: { position: "absolute", left: -4, right: -4, top: -4, bottom: -4, borderRadius: 999, borderWidth: 3, borderColor: colors.goldBright, backgroundColor: "rgba(232,196,90,0.09)" },
  countBadge: {
    position: "absolute",
    right: 18,
    bottom: -1,
    minWidth: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "#050b18",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.17)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5
  },
  localCountCompact: {
    right: 24,
    bottom: 8,
    minWidth: 22,
    height: 22,
    borderRadius: 11
  },
  countText: {
    color: colors.ivory,
    fontSize: 11,
    fontWeight: "900"
  }
});
