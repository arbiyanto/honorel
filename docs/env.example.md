# Environment Variables

## Application
```bash
NODE_ENV=production
LOG_LEVEL=info               # debug, info, warn, error
```

## Cache
```bash
CACHE_DRIVER=redis           # memory, redis
UPSTASH_REDIS_URL=https://xxx.upstash.io
UPSTASH_REDIS_TOKEN=xxx
```

## Queue
```bash
QUEUE_DRIVER=redis           # sync, memory, redis
# Uses same UPSTASH_* variables as cache
```

## Storage
```bash
STORAGE_DRIVER=s3            # local, s3, r2

# AWS S3
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
AWS_S3_BUCKET=xxx
AWS_REGION=us-east-1
AWS_S3_PUBLIC_URL=https://cdn.example.com

# Cloudflare R2
R2_ACCESS_KEY_ID=xxx
R2_SECRET_ACCESS_KEY=xxx
R2_BUCKET=xxx
R2_ACCOUNT_ID=xxx
R2_PUBLIC_URL=https://cdn.example.com
```

## Mail
```bash
MAIL_DRIVER=resend           # log, resend
RESEND_API_KEY=re_xxx
MAIL_FROM_ADDRESS=noreply@example.com
```

## Example .env
```bash
NODE_ENV=development
LOG_LEVEL=debug

CACHE_DRIVER=memory
QUEUE_DRIVER=sync
STORAGE_DRIVER=local
MAIL_DRIVER=log
```
