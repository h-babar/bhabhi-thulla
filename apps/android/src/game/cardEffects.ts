export const CARD_EFFECTS=["Off","Smoke","Ember","Aurora","Frost","Volt"] as const;
export type CardEffect = typeof CARD_EFFECTS[number];

export function allowedEffect(value:unknown,signedIn:boolean):CardEffect {
  return signedIn && CARD_EFFECTS.some(v=>v===value) ? value as CardEffect : "Off";
}
