import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { registerPushToken } from "@/services/api";

const DEVICE_KEY = "bhabhi-thulla.android.push-device.v1";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

export async function configureNotificationChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Promise.all([
    Notifications.setNotificationChannelAsync("game-invites", { name: "Game invites", importance: Notifications.AndroidImportance.HIGH, sound: "default", vibrationPattern: [0, 180, 100, 180] }),
    Notifications.setNotificationChannelAsync("tournaments", { name: "Tournaments", importance: Notifications.AndroidImportance.DEFAULT, sound: "default" }),
    Notifications.setNotificationChannelAsync("social", { name: "Friends and social", importance: Notifications.AndroidImportance.DEFAULT, sound: "default" }),
    Notifications.setNotificationChannelAsync("rewards", { name: "Rewards and challenges", importance: Notifications.AndroidImportance.LOW })
  ]);
}

export async function enablePushNotifications(authToken?: string): Promise<{ ok: boolean; error?: string }> {
  if (!authToken) return { ok: false, error: "Sign in with Google to receive invitations on every device." };
  if (!Device.isDevice) return { ok: false, error: "Push notifications require a physical Android device." };
  await configureNotificationChannels();
  const existing = await Notifications.getPermissionsAsync();
  const permission = existing.granted ? existing : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return { ok: false, error: "Notification permission was not granted." };
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
    ?? Constants.easConfig?.projectId
    ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return { ok: false, error: "EAS project ID is not configured yet. Run eas init before the release build." };
  try {
    const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const deviceId = await getDeviceId();
    await registerPushToken(authToken, pushToken, deviceId);
    return { ok: true };
  } catch {
    return { ok: false, error: "This device could not register for notifications. Try again after reconnecting." };
  }
}

export function notificationRoute(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const record = data as Record<string, unknown>;
  if (typeof record.roomCode === "string" && /^[A-Z0-9]{6}$/i.test(record.roomCode)) return `/join/${record.roomCode.toUpperCase()}`;
  if (typeof record.route === "string" && record.route.startsWith("/")) return record.route;
  return undefined;
}

async function getDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const id = Crypto.randomUUID();
  await AsyncStorage.setItem(DEVICE_KEY, id);
  return id;
}
