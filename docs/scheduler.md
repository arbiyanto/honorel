# Scheduler

Cron-like task scheduling for periodic jobs.

## Usage

### Schedule Tasks
```typescript
import { scheduler, startScheduler } from './framework';

// Common patterns
scheduler.everyMinute('check-health', async () => {
    await pingHealthEndpoint();
});

scheduler.everyFiveMinutes('sync-data', async () => {
    await syncExternalData();
});

scheduler.hourly('cleanup-temp', async () => {
    await cleanupTempFiles();
});

scheduler.daily('generate-reports', async () => {
    await generateDailyReports();
});

scheduler.dailyAt('send-digest', 9, 0, async () => {
    await sendMorningDigest(); // 9:00 AM
});

scheduler.weekly('backup', async () => {
    await createWeeklyBackup();
});

// Custom cron expression
scheduler.cron('custom', '0 */6 * * *', async () => {
    await runEvery6Hours();
});

// Start the scheduler
startScheduler();
```

### Cron Expression Format
```
* * * * *
│ │ │ │ │
│ │ │ │ └── Day of week (0-6, Sunday=0)
│ │ │ └──── Month (1-12)
│ │ └────── Day of month (1-31)
│ └──────── Hour (0-23)
└────────── Minute (0-59)
```

Supported patterns:
- `*` - Every value
- `*/5` - Every 5 units
- `1,2,3` - Specific values
- `5` - Single value

### Control
```typescript
import { startScheduler, stopScheduler, getScheduledTasks } from './framework';

startScheduler();  // Start checking every minute
stopScheduler();   // Stop scheduler

// Debug
const tasks = getScheduledTasks();
console.log(tasks);
```
