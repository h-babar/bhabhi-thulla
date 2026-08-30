import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { configureNotificationChannels, notificationRoute } from "@/services/notifications";

export function useNotificationRouting(): void {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS === "web") return;
    void configureNotificationChannels();
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = response ? notificationRoute(response.notification.request.content.data) : undefined;
      if (route) router.push(route as never);
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    void Notifications.getLastNotificationResponseAsync().then(open);
    return () => subscription.remove();
  }, [router]);
}
