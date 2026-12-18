import {countries,flag} from "@getaway-cards/shared";
import {Phrase} from "@/store/language";
import { BUILT_IN_AVATARS, type ProfileImageType } from "@getaway-cards/shared";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useNativeAuthStore } from "@/store/authStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function EditProfileScreen() {
  const router = useRouter();
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const loading = useNativeAuthStore((state) => state.loading);
  const error = useNativeAuthStore((state) => state.error);
  const updateProfile = useNativeAuthStore((state) => state.updateProfile);
  const continueAsGuest = useNativeAuthStore((state) => state.continueAsGuest);
  const [displayName, setDisplayName] = useState(profile?.displayName ?? guest?.displayName ?? "Player");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [finding,find]=useState(false);
  const [country, setCountry] = useState(profile?.country ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [avatarId, setAvatarId] = useState(profile?.selectedAvatarId ?? guest?.avatarId ?? "avatar_01");
  const [imageType, setImageType] = useState<ProfileImageType>(profile?.activeImageType === "google" ? "google" : profile?.activeImageType === "initials" ? "initials" : "avatar");
  const previewUrl = imageType === "google" ? profile?.googlePhotoUrl : undefined;
  const save = async () => {
    const ok = profile
      ? await updateProfile({ displayName, username, country, bio, avatarId, selectedAvatarId: avatarId, activeImageType: imageType })
      : await continueAsGuest(displayName, avatarId);
    if (ok) router.back();
  };

  return <AppScreen title="Edit Profile" eyebrow="PLAYER IDENTITY" back>
    <View style={[styles.preview, glassPanel]}>
      <PlayerAvatar name={displayName} url={previewUrl} avatarId={imageType === "avatar" ? avatarId : undefined} size={92} online />
      <View style={styles.grow}><Text style={styles.kicker}>LIVE PREVIEW</Text><Text style={styles.previewName}>{displayName || "Player"}</Text><Text style={styles.muted}>{profile ? `@${username || profile.username}` : "Guest profile on this device"}</Text></View>
    </View>

    <View style={[styles.panel, glassPanel]}>
      <Text style={styles.section}>PROFILE DETAILS</Text>
      <Field label="Display name" value={displayName} onChangeText={setDisplayName} maxLength={24} placeholder="Your table name" />
      {profile && <Field autoCapitalize="none" label="Username" value={username} onChangeText={setUsername} maxLength={20} placeholder="unique_username" />}
      {profile && <View style={{gap:8}}>
       <Field label="Country · optional" value={country} onChangeText={v=>{find(true);setCountry(v)}} maxLength={56} placeholder="Search by country name" />
       <Text style={{color:"#b9d9e1"}}>{flag(country)} Public on rankings · Change every 30 days. Clear to hide.</Text>
       {finding&&Object.keys(countries).filter(c=>c.toLowerCase().includes(country.toLowerCase())).slice(0,5).map(c=><Text key={c} style={{color:"#ffdc89",padding:8}} onPress={()=>{setCountry(c);find(false)}}>{flag(c)}  {c}</Text>)}
      </View>}
      {profile && <Field multiline label="Short bio" value={bio} onChangeText={setBio} maxLength={160} placeholder="Tell the table about your game" />}
    </View>

    {profile && <View style={[styles.panel, glassPanel]}><Text style={styles.section}>PROFILE IMAGE</Text><View style={styles.imageTypes}><Choice label="Game avatar" active={imageType === "avatar"} onPress={() => setImageType("avatar")} />{profile.googlePhotoUrl && <Choice label="Google photo" active={imageType === "google"} onPress={() => setImageType("google")} />}<Choice label="Initials" active={imageType === "initials"} onPress={() => setImageType("initials")} /></View></View>}

    <View style={[styles.panel, glassPanel]}>
      <View style={styles.galleryHead}><View><Text style={styles.section}>GAME AVATARS</Text><Text style={styles.galleryTitle}><Phrase label={"Choose your table look"}/></Text></View><MaterialCommunityIcons name="shield-crown-outline" size={28} color={colors.goldBright} /></View>
      <View style={styles.gallery}>{BUILT_IN_AVATARS.map((avatar) => <Pressable accessibilityLabel={`Choose ${avatar.name}`} key={avatar.id} onPress={() => { setAvatarId(avatar.id); setImageType("avatar"); }} style={[styles.avatarChoice, avatarId === avatar.id && imageType === "avatar" && styles.avatarSelected]}><PlayerAvatar name={avatar.name} avatarId={avatar.id} size={55} /><Text numberOfLines={1} style={styles.avatarName}>{avatar.name}</Text>{avatarId === avatar.id && imageType === "avatar" && <View style={styles.check}><MaterialCommunityIcons name="check" size={14} color={colors.ink} /></View>}</Pressable>)}</View>
    </View>
    {error && <Text style={styles.error}>{error}</Text>}
    <Pressable disabled={loading} onPress={() => void save()} style={styles.save}><MaterialCommunityIcons name="content-save-outline" size={21} color={colors.ink} /><Text style={styles.saveText}>{loading ? "SAVING..." : "SAVE PROFILE"}</Text></Pressable>
  </AppScreen>;
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; maxLength: number; placeholder: string; multiline?: boolean; autoCapitalize?: "none" }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput disableFullscreenUI keyboardAppearance="dark" selectionColor="#EBC074" autoCorrect={!!props.multiline} autoCapitalize={props.multiline?"sentences":"words"} returnKeyType={props.multiline?"default":"done"} placeholderTextColor="#B6D9DD" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  preview: { borderRadius: 22, padding: 20, flexDirection: "row", alignItems: "center", gap: 16 },
  grow: { flex: 1 },
  kicker: { ...type.label, color: colors.gold, fontSize: 10 },
  previewName: { color: colors.ivory, fontSize: 25, fontWeight: "700", marginTop: 4 },
  muted: { color: colors.ivoryMuted, fontSize: 10, marginTop: 3 },
  panel: { borderRadius: 20, padding: 18, gap: 12 },
  section: { ...type.label, color: colors.gold, fontSize: 10 },
  field: { gap: 6 },
  fieldLabel: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "800" },
  input: { minHeight: 52, borderRadius: 15, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "#194A5E", color: colors.ivory, paddingHorizontal: 15, fontSize: 13, fontWeight: "700" },
  multiline: { minHeight: 90, paddingTop: 14, textAlignVertical: "top" },
  imageTypes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minHeight: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.whiteLine, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  choiceActive: { borderColor: colors.emerald, backgroundColor: "#2A6574" },
  choiceText: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "800" },
  choiceTextActive: { color: colors.emeraldSoft },
  galleryHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  galleryTitle: { color: colors.ivory, fontSize: 18, fontWeight: "700", marginTop: 3 },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  avatarChoice: { width: 94, minHeight: 91, borderRadius: 17, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "#2A6276", alignItems: "center", justifyContent: "center", gap: 6 },
  avatarSelected: { borderColor: colors.gold, backgroundColor: "#5E5B4C" },
  avatarName: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "800", maxWidth: 78 },
  check: { position: "absolute", right: 5, top: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  error: { color: colors.danger, textAlign: "center", fontWeight: "700" },
  save: { minHeight: 58, borderRadius: 19, backgroundColor: colors.emerald, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  saveText: { color: colors.ink, fontSize: 13, fontWeight: "700", letterSpacing: 1 }
});
