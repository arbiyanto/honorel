/**
 * Notification Manager
 * Orchestrates sending notifications across multiple channels
 */

import {
    type NotificationChannel,
    type Notifiable,
    type Notification,
    MailChannel,
    DatabaseChannel,
} from './channels';

export type { NotificationChannel, Notifiable, Notification };

// Registered channels
const channels = new Map<string, NotificationChannel>();

// Register default channels
channels.set('mail', new MailChannel());
channels.set('database', new DatabaseChannel());

/**
 * Register a notification channel
 */
export function registerChannel(name: string, channel: NotificationChannel): void {
    channels.set(name, channel);
}

/**
 * Send a notification to a notifiable entity
 */
export async function notify(notifiable: Notifiable, notification: Notification): Promise<void> {
    const viaChannels = notification.via();

    for (const channelName of viaChannels) {
        const channel = channels.get(channelName);

        if (!channel) {
            console.warn(`[NOTIFICATION] Unknown channel: ${channelName}`);
            continue;
        }

        try {
            await channel.send(notifiable, notification);
        } catch (error) {
            console.error(`[NOTIFICATION] Failed to send via ${channelName}:`, error);
        }
    }
}

/**
 * Send a notification to multiple notifiable entities
 */
export async function notifyAll(
    notifiables: Notifiable[],
    notification: Notification
): Promise<void> {
    await Promise.all(notifiables.map(n => notify(n, notification)));
}

export { MailChannel, DatabaseChannel };
