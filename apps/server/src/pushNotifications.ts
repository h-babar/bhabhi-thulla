import type { FriendNotification } from "@getaway-cards/shared";
import type { GameDatabase } from "./db.js";

interface PushMessage {
  title: string;
  body: string;
  channelId: "game-invites" | "social" | "tournaments" | "rewards";
  data?: Record<string, string>;
}

export class PushNotificationService {
  constructor(private readonly db: GameDatabase) {}

  sendFriendNotification(userId: string, notification: FriendNotification): void {
    const roomCode = notification.invite?.status === "pending" ? notification.invite.sender.presence.activity.match(/[A-Z0-9]{6}/)?.[0] : undefined;
    void this.send(userId, {
      title: notification.type === "invite" ? "Game invitation" : "Bhabhi Thulla",
      body: notification.message,
      channelId: notification.type === "invite" ? "game-invites" : "social",
      data: {
        route: notification.type === "invite" && notification.invite ? "/(tabs)/social" : "/(tabs)/social",
        ...(notification.invite ? { inviteId: notification.invite.id } : {}),
        ...(roomCode ? { roomCode } : {})
      }
    });
  }

  async send(userId: string, message: PushMessage): Promise<void> {
    const registrations = this.db.listPushTokens(userId);
    if (!registrations.length) return;
    const payloads = registrations.map((registration) => ({
      to: registration.token,
      sound: "default",
      title: message.title,
      body: message.body,
      data: { ...message.data, channelId: message.channelId },
      channelId: message.channelId,
      priority: message.channelId === "game-invites" ? "high" : "normal"
    }));
    try {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payloads)
      });
      if (!response.ok) return;
      const result = await response.json() as { data?: Array<{ status: string; details?: { error?: string } }> };
      result.data?.forEach((ticket, index) => {
        if (ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
          const token = registrations[index]?.token;
          if (token) this.db.removePushTokenEverywhere(token);
        }
      });
    } catch {
      // Push is best-effort; Socket.IO delivery remains the live source of truth.
    }
  }
}
