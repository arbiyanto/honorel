/**
 * Notification Channel Interface
 */
export interface NotificationChannel {
    send(notifiable: Notifiable, notification: Notification): Promise<boolean>;
}

/**
 * Notifiable entity (user or any entity that can receive notifications)
 */
export interface Notifiable {
    id: string;
    email?: string;
    routeNotificationFor?(channel: string): string | null;
}

/**
 * Base notification class
 */
export interface Notification {
    readonly type: string;
    via(): string[]; // Channels to use
    toMail?(notifiable: Notifiable): MailData;
    toDatabase?(notifiable: Notifiable): Record<string, unknown>;
}

export interface MailData {
    subject: string;
    text?: string;
    html?: string;
}
