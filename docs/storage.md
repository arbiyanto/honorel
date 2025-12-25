# Storage

## Drivers
- `LocalDriver` - Filesystem (dev)
- `S3Driver` - AWS S3 (production)
- `R2Driver` - Cloudflare R2 (production)

## Configuration
```bash
STORAGE_DRIVER=s3  # or 'r2', 'local'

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

```typescript
import { configureStorageFromEnv } from './framework';
configureStorageFromEnv();
```

## Usage

```typescript
import { storage, disk } from './framework';

// Basic operations
await storage.put('uploads/file.pdf', buffer);
await storage.put('uploads/image.jpg', buffer, { contentType: 'image/jpeg' });
const content = await storage.get('uploads/file.pdf');
await storage.delete('uploads/file.pdf');
await storage.exists('uploads/file.pdf');
const url = await storage.url('uploads/file.pdf');

// Copy/move
await storage.copy('from.pdf', 'to.pdf');
await storage.move('from.pdf', 'to.pdf');

// Convenience
const url = await storage.putAndGetUrl('file.pdf', buffer);
```

## Multiple Disks
```typescript
import { disk, registerDisk, S3Driver } from './framework';

// Register additional disk
registerDisk('backups', new S3Driver({ bucket: 'backups', ... }));

// Use specific disk
await disk('backups').put('backup.sql', data);
await disk('local').get('temp/file.txt');
```
