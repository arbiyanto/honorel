# Mail

## Drivers
- `LogDriver` - Console output (dev)
- `ResendDriver` - Resend API (production)

## Configuration
```bash
MAIL_DRIVER=resend           # or 'log'
RESEND_API_KEY=re_xxx
MAIL_FROM_ADDRESS=noreply@example.com
```

```typescript
import { configureMailFromEnv } from './framework';
configureMailFromEnv();
```

## Usage

```typescript
import { mail } from './framework';

// Full message
await mail.send({
    to: 'user@example.com',
    subject: 'Welcome!',
    html: '<h1>Hello</h1>',
    text: 'Hello',
    from: 'custom@example.com',
    replyTo: 'support@example.com',
    cc: ['cc@example.com'],
    bcc: ['bcc@example.com'],
});

// Simple helpers
await mail.sendText('user@example.com', 'Subject', 'Plain text body');
await mail.sendHtml('user@example.com', 'Subject', '<h1>HTML</h1>');
```

## Direct Driver Access
```typescript
import { setMailDriver, ResendDriver } from './framework';

const resend = new ResendDriver('re_xxx', 'noreply@example.com');
setMailDriver(resend);
```
