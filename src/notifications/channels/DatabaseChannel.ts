/**
 * Database Notification Channel
 * Stores notifications in the database for later retrieval
 * Note: This is a stub implementation. Consumers should provide their own
 * database integration for storing notifications.
 */

import type { NotificationChannel, Notifiable, Notification } from './types';

export class DatabaseChannel implements NotificationChannel {
    async send(notifiable: Notifiable, notification: Notification): Promise<boolean> {
        if (!notification.toDatabase) {
            return false;
        }

        const data = notification.toDatabase(notifiable);

        // Stub implementation - consumers should override this
        // with their own database integration
        console.log(`[NOTIFICATION] Database notification for ${notifiable.id}:`, {
            type: notification.type,
            data,
        });

        return true;
    }
}
