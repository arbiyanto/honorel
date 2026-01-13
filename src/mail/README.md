# Honorel Mail

Laravel-style Mail/Mailables for Bun + Hono applications.

## Installation

```bash
# From your project
bun add honorel
```

## Quick Start

### 1. Configure Mail Driver

```typescript
import { configureMailFromEnv } from "honorel/mail";

// Configure from environment variables
configureMailFromEnv();
```

Environment variables:

```env
MAIL_DRIVER=resend         # log, resend, smtp, ses
RESEND_API_KEY=re_xxx      # For Resend driver
MAIL_FROM_ADDRESS=noreply@example.com
```

### 2. Create a Mailable

```typescript
import { Mailable, Envelope, Content } from "honorel/mail";

class WelcomeMail extends Mailable {
  constructor(private user: { name: string; email: string }) {
    super();
  }

  envelope(): Envelope {
    return new Envelope({
      subject: `Welcome, ${this.user.name}!`,
      tags: ["welcome", "onboarding"],
    });
  }

  content(): Content {
    return Content.html(`
      <h1>Welcome ${this.user.name}!</h1>
      <p>Thanks for joining our platform.</p>
    `);
  }
}
```

### 3. Send Email

```typescript
import { Mail } from "honorel/mail";

// Send to recipient
await Mail.to("user@example.com").send(new WelcomeMail(user));

// With CC and BCC
await Mail.to("user@example.com")
  .cc("manager@example.com")
  .bcc("admin@example.com")
  .send(new WelcomeMail(user));
```

## Features

### Content Types

```typescript
// HTML
Content.html("<h1>Hello</h1>");

// Plain text
Content.text("Hello");

// Both HTML and text
Content.htmlAndText("<h1>Hello</h1>", "Hello");

// Markdown (auto-converts to HTML with plain text fallback)
Content.markdown(
  `
  # Welcome {{name}}!
  Thanks for **joining** our platform.
  [Get Started]({{url}})
`,
  { name: "John", url: "/dashboard" }
);
```

### Attachments

```typescript
import { Attachment } from "honorel/mail";

class ReportMail extends Mailable {
  attachments(): Attachment[] {
    return [
      Attachment.fromPath("/path/to/report.pdf"),
      Attachment.fromData(buffer, "invoice.pdf").withMime("application/pdf"),
    ];
  }
}
```

### Queue Integration

```typescript
// Send in background
await Mail.to("user@example.com").queue(new WelcomeMail(user));

// Send with delay (ms or Date)
await Mail.to("user@example.com").later(60000, new WelcomeMail(user));

// Register job handler (in your worker)
import { registerMailJobHandler } from "honorel/mail";
registerMailJobHandler();
```

### Events

```typescript
import { Mail } from "honorel/mail";

// Before sending
Mail.onSending((event) => {
  console.log("Sending to:", event.message.to);
  // event.cancel() to prevent sending
});

// After sending
Mail.onSent((event) => {
  console.log("Sent:", event.result.messageId);
});
```

### Testing

```typescript
import { Mail, WelcomeMail } from "honorel/mail";

// Replace with fake driver
const fake = Mail.fake();

// Run code that sends email
await sendWelcomeEmail(user);

// Assertions
fake.assertSent(WelcomeMail);
fake.assertSent(WelcomeMail, (mail, msg) =>
  msg.to.includes("test@example.com")
);
fake.assertSentCount(1);
fake.assertNothingQueued();

// Get sent mails for inspection
const sent = fake.sent(WelcomeMail);
expect(sent[0].message.subject).toBe("Welcome!");

// Restore real driver
Mail.restore();
```

## Drivers

| Driver   | Config                                                     |
| -------- | ---------------------------------------------------------- |
| `log`    | Logs to console (dev)                                      |
| `resend` | `RESEND_API_KEY`                                           |
| `smtp`   | `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` |
| `ses`    | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` |

## API Reference

### Mail Facade

```typescript
Mail.to(address); // Start pending mail
Mail.send(mailable); // Send immediately
Mail.queue(mailable); // Queue for background
Mail.fake(); // Replace with fake for testing
Mail.restore(); // Restore real driver
Mail.onSending(fn); // Register sending listener
Mail.onSent(fn); // Register sent listener
```

### Mailable

```typescript
abstract envelope(): Envelope;     // Required
abstract content(): Content;       // Required
attachments(): Attachment[];       // Optional
headers(): Headers;                // Optional
```

### Envelope

```typescript
new Envelope({
  from?: Address,
  to?: Address[],
  cc?: Address[],
  bcc?: Address[],
  replyTo?: Address,
  subject: string,
  tags?: string[],
  metadata?: Record<string, string | number>,
});
```

## License

MIT
