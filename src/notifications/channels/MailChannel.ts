/**
 * Mail Notification Channel
 */

import type { NotificationChannel, Notifiable, Notification } from './types';
import { mail } from '../../mail';

export class MailChannel implements NotificationChannel {
    async send(notifiable: Notifiable, notification: Notification): Promise<boolean> {
        if (!notification.toMail) {
            return false;
        }

        // Get email address
        const email = notifiable.routeNotificationFor?.('mail') || notifiable.email;
        if (!email) {
            console.warn(`[NOTIFICATION] No email for notifiable ${notifiable.id}`);
            return false;
        }

        const mailData = notification.toMail(notifiable);

        const result = await mail.send({
            to: email,
            subject: mailData.subject,
            text: mailData.text,
            html: mailData.html,
        });

        return result.success;
    }
}
