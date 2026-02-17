import { describe, test, expect, beforeEach, spyOn, afterEach } from 'bun:test';
import { notify, notifyAll, registerChannel, DatabaseChannel } from '../src/notifications';
import type { NotificationChannel, Notifiable, Notification } from '../src/notifications';

// --- Test helpers ---

class TestChannel implements NotificationChannel {
    public sentNotifications: Array<{ notifiable: Notifiable; notification: Notification }> = [];
    async send(notifiable: Notifiable, notification: Notification): Promise<boolean> {
        this.sentNotifications.push({ notifiable, notification });
        return true;
    }
}

function createTestNotifiable(overrides: Partial<Notifiable> = {}): Notifiable {
    return {
        id: 'user-1',
        email: 'test@example.com',
        ...overrides,
    };
}

function createTestNotification(channels: string[], overrides: Partial<Notification> = {}): Notification {
    return {
        type: 'test-notification',
        via: () => channels,
        toDatabase: (n) => ({ message: 'test', userId: n.id }),
        ...overrides,
    };
}

describe('Notifications', () => {
    let logSpy: any;
    let warnSpy: any;

    beforeEach(() => {
        logSpy = spyOn(console, 'log').mockImplementation(() => {});
        warnSpy = spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        logSpy.mockRestore();
        warnSpy.mockRestore();
    });

    test('notify sends to a single channel', async () => {
        const channel = new TestChannel();
        registerChannel('test', channel);
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['test']);
        await notify(notifiable, notification);
        expect(channel.sentNotifications.length).toBe(1);
        expect(channel.sentNotifications[0].notifiable.id).toBe('user-1');
    });

    test('notify sends to multiple channels', async () => {
        const ch1 = new TestChannel();
        const ch2 = new TestChannel();
        registerChannel('ch1', ch1);
        registerChannel('ch2', ch2);
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['ch1', 'ch2']);
        await notify(notifiable, notification);
        expect(ch1.sentNotifications.length).toBe(1);
        expect(ch2.sentNotifications.length).toBe(1);
    });

    test('notify warns on unknown channel', async () => {
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['nonexistent-channel-xyz']);
        await notify(notifiable, notification);
        expect(warnSpy).toHaveBeenCalled();
    });

    test('notify handles channel send failure gracefully', async () => {
        const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
        const failingChannel: NotificationChannel = {
            send: async () => { throw new Error('Send failed'); },
        };
        registerChannel('failing', failingChannel);
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['failing']);
        // Should not throw
        await notify(notifiable, notification);
        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();
    });

    test('notifyAll sends to multiple notifiables', async () => {
        const channel = new TestChannel();
        registerChannel('bulk-test', channel);
        const notifiables = [
            createTestNotifiable({ id: 'user-1' }),
            createTestNotifiable({ id: 'user-2' }),
            createTestNotifiable({ id: 'user-3' }),
        ];
        const notification = createTestNotification(['bulk-test']);
        await notifyAll(notifiables, notification);
        expect(channel.sentNotifications.length).toBe(3);
    });

    test('registerChannel overwrites existing channel', async () => {
        const oldChannel = new TestChannel();
        const newChannel = new TestChannel();
        registerChannel('overwrite-test', oldChannel);
        registerChannel('overwrite-test', newChannel);
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['overwrite-test']);
        await notify(notifiable, notification);
        expect(oldChannel.sentNotifications.length).toBe(0);
        expect(newChannel.sentNotifications.length).toBe(1);
    });
});

describe('DatabaseChannel', () => {
    let logSpy: any;

    beforeEach(() => {
        logSpy = spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        logSpy.mockRestore();
    });

    test('sends notification with toDatabase data', async () => {
        const channel = new DatabaseChannel();
        const notifiable = createTestNotifiable();
        const notification = createTestNotification(['database'], {
            toDatabase: (n) => ({ action: 'created', userId: n.id }),
        });
        const result = await channel.send(notifiable, notification);
        expect(result).toBe(true);
        expect(logSpy).toHaveBeenCalled();
    });

    test('returns false when notification has no toDatabase', async () => {
        const channel = new DatabaseChannel();
        const notifiable = createTestNotifiable();
        const notification: Notification = {
            type: 'no-db',
            via: () => ['database'],
        };
        const result = await channel.send(notifiable, notification);
        expect(result).toBe(false);
    });
});
