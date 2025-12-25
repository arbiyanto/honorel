# Mail

## Drivers
- `LogDriver` - Console output (dev)
- `ResendDriver` - Resend API (production)
- `SmtpDriver` - SMTP server (Mailhog, Mailtrap, etc.)
- `SesDriver` - AWS SES (production)

## Configuration
```bash
MAIL_DRIVER=resend           # 'log', 'smtp', 'ses'
RESEND_API_KEY=re_xxx
MAIL_FROM_ADDRESS=noreply@example.com

# SMTP (Mailhog)
MAIL_HOST=localhost
MAIL_PORT=1025
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_ENCRYPTION=

# AWS SES
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx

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
import { setMailDriver, ResendDriver, SmtpDriver, SesDriver } from './framework';

// Resend
const resend = new ResendDriver('re_xxx', 'noreply@example.com');
setMailDriver(resend);

// SMTP
const smtp = new SmtpDriver({
    host: 'localhost',
    port: 1025,
    secure: false
});
setMailDriver(smtp);

// SES
const ses = new SesDriver({
    region: 'us-east-1'
});
setMailDriver(ses);
```
