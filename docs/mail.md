# Mail

Laravel-style Mail/Mailables for Hono + Bun.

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

# AWS SES
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
```

```typescript
import { configureMailFromEnv } from "honorel/mail";
configureMailFromEnv();
```

## Mailable Classes (NEW)

```typescript
import { Mailable, Envelope, Content, Mail } from "honorel/mail";

class WelcomeMail extends Mailable {
  constructor(private user: { name: string }) {
    super();
  }

  envelope() {
    return new Envelope({
      subject: `Welcome, ${this.user.name}!`,
      tags: ["welcome"],
    });
  }

  content() {
    return Content.markdown(
      `
      # Welcome {{name}}!
      Thanks for joining.
    `,
      { name: this.user.name }
    );
  }
}

// Send
await Mail.to("user@example.com").send(new WelcomeMail(user));

// Queue
await Mail.to("user@example.com").queue(new WelcomeMail(user));
```

## Content Types

```typescript
Content.html("<h1>Hello</h1>");
Content.text("Hello");
Content.htmlAndText("<h1>Hi</h1>", "Hi");
Content.markdown("# Hello **World**");
```

## Testing

```typescript
const fake = Mail.fake();
await sendEmail();
fake.assertSent(WelcomeMail);
Mail.restore();
```

## Legacy API

```typescript
import { mail } from "honorel/mail";

await mail.send({ to: "user@example.com", subject: "Hi", html: "<h1>Hi</h1>" });
await mail.sendText("user@example.com", "Subject", "Body");
await mail.sendHtml("user@example.com", "Subject", "<h1>Hi</h1>");
```
