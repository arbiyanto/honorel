# Notifications

## Channels
- `MailChannel` - Send via email
- `DatabaseChannel` - Store in database

## Usage

### Define Notification
```typescript
import type { Notification, Notifiable } from './framework';

const WelcomeNotification: Notification = {
    type: 'welcome',
    
    via() {
        return ['mail', 'database'];
    },
    
    toMail(notifiable) {
        return {
            subject: 'Welcome!',
            html: `<h1>Hello ${notifiable.email}</h1>`,
        };
    },
    
    toDatabase(notifiable) {
        return {
            message: 'Welcome to our platform!',
            action: '/getting-started',
        };
    },
};
```

### Send Notification
```typescript
import { notify, notifyAll } from './framework';

// Single user
await notify(user, WelcomeNotification);

// Multiple users
await notifyAll(users, WelcomeNotification);
```

### Custom Routing
```typescript
const user = {
    id: '123',
    email: 'user@example.com',
    routeNotificationFor(channel: string) {
        if (channel === 'mail') return 'alternate@example.com';
        return null;
    },
};
```

### Register Custom Channel
```typescript
import { registerChannel, type NotificationChannel } from './framework';

const slackChannel: NotificationChannel = {
    async send(notifiable, notification) {
        // Send to Slack
        return true;
    },
};

registerChannel('slack', slackChannel);
```
