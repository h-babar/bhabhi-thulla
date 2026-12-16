import {useT} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { colors, glassPanel, type } from "@/theme/tokens";

const rules = [
  ["cards-playing-spade", "Ace of Spades opens", "The server deals all 52 cards. The player holding A of Spades must lead the first trick with it."],
  ["cards-outline", "Follow the led suit", "If you hold the suit that was led, you must play that suit. The server rejects every illegal move."],
  ["alert-decagram-outline", "Dhulla", "If you cannot follow suit, throw any card. The trick ends immediately and the highest led-suit card already on the table picks up the trick."],
  ["shield-check-outline", "Clear a clean trick", "When no Dhulla is thrown, every active player plays once. The highest card in the led suit clears the table and leads next."],
  ["hand-back-left-outline", "Take the next hand", "Before leading a fresh trick, you may take all cards from the next active player once. They escape and you keep the lead."],
  ["timer-sand", "Timer and Auto Play", "A timeout triggers a legal server play. After repeated inactivity, a temporary bot protects the same seat until the player returns."],
  ["trophy-outline", "Escape first", "Empty your hand to become safe. The last player holding cards is Bhabhi. Escape points decide multi-round matches and tournament progress."]
] as const;

export function RulesScreen() {
  const t=useT();
  return (
    <AppScreen title="How to Play" eyebrow="SERVER-VALIDATED RULES" back>
      <View style={[styles.goal, glassPanel]}>
        <Text style={styles.goalLabel}>{t("THE GOAL")}</Text>
        <Text style={styles.goalTitle}>{t("Empty your hand. Do not become Bhabhi.")}</Text>
        <Text style={styles.goalBody}>{t("Deck, turn order, legal moves, timers, trick results and final standings are controlled by the game server.")}</Text>
      </View>
      <View style={styles.grid}>
        {rules.map(([icon, title, body], index) => (
          <View key={title} style={[styles.rule, glassPanel]}>
            <View style={styles.number}><Text style={styles.numberText}>{index + 1}</Text></View>
            <MaterialCommunityIcons name={icon} size={27} color={index === 2 ? colors.goldBright : colors.emerald} />
            <Text style={styles.title}>{t(title)}</Text>
            <Text style={styles.body}>{t(body)}</Text>
          </View>
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  goal: { borderRadius: 22, padding: 22 },
  goalLabel: { ...type.label, color: colors.gold, fontSize: 10 },
  goalTitle: { color: colors.ivory, fontSize: 24, fontWeight: "700", marginTop: 6 },
  goalBody: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 19, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  rule: { minWidth: 260, flexBasis: 280, flexGrow: 1, minHeight: 175, borderRadius: 20, padding: 18 },
  number: { position: "absolute", right: 15, top: 15, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(246,204,131,0.2)", alignItems: "center", justifyContent: "center" },
  numberText: { color: colors.goldBright, fontWeight: "700", fontSize: 10 },
  title: { color: colors.ivory, fontSize: 17, fontWeight: "700", marginTop: 13 },
  body: { color: colors.ivoryMuted, fontSize: 11, lineHeight: 17, marginTop: 7 }
});
