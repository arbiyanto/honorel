/**
 * Task Scheduler
 * Cron-like task scheduling for periodic jobs
 */

type ScheduledTask = {
    name: string;
    cronExpression: string;
    handler: () => Promise<void>;
    lastRun?: Date;
    nextRun?: Date;
};

// Registered tasks
const tasks: ScheduledTask[] = [];

// Scheduler running state
let isRunning = false;
let schedulerInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Parse a simple cron expression (supports basic patterns)
 * Format: minute hour day month weekday
 * Supports: asterisk (any), numbers, and step values (star-slash-5)
 */
function parseCronExpression(expression: string): { minute: number[]; hour: number[]; day: number[]; month: number[]; weekday: number[] } {
    const parts = expression.split(' ');
    if (parts.length !== 5) {
        throw new Error('Invalid cron expression');
    }

    const parseField = (field: string, min: number, max: number): number[] => {
        if (field === '*') {
            return Array.from({ length: max - min + 1 }, (_, i) => min + i);
        }

        if (field.startsWith('*/')) {
            const step = parseInt(field.slice(2), 10);
            return Array.from({ length: max - min + 1 }, (_, i) => min + i).filter(n => n % step === 0);
        }

        if (field.includes(',')) {
            return field.split(',').map(n => parseInt(n, 10));
        }

        return [parseInt(field, 10)];
    };

    return {
        minute: parseField(parts[0], 0, 59),
        hour: parseField(parts[1], 0, 23),
        day: parseField(parts[2], 1, 31),
        month: parseField(parts[3], 1, 12),
        weekday: parseField(parts[4], 0, 6),
    };
}

/**
 * Check if a task should run now
 */
function shouldRunNow(expression: string): boolean {
    const now = new Date();
    const parsed = parseCronExpression(expression);

    return (
        parsed.minute.includes(now.getMinutes()) &&
        parsed.hour.includes(now.getHours()) &&
        parsed.day.includes(now.getDate()) &&
        parsed.month.includes(now.getMonth() + 1) &&
        parsed.weekday.includes(now.getDay())
    );
}

/**
 * Register a scheduled task
 */
export function schedule(
    name: string,
    cronExpression: string,
    handler: () => Promise<void>
): void {
    tasks.push({ name, cronExpression, handler });
}

/**
 * Common schedule helpers
 */
export const scheduler = {
    /**
     * Run every minute
     */
    everyMinute(name: string, handler: () => Promise<void>): void {
        schedule(name, '* * * * *', handler);
    },

    /**
     * Run every 5 minutes
     */
    everyFiveMinutes(name: string, handler: () => Promise<void>): void {
        schedule(name, '*/5 * * * *', handler);
    },

    /**
     * Run every hour
     */
    hourly(name: string, handler: () => Promise<void>): void {
        schedule(name, '0 * * * *', handler);
    },

    /**
     * Run daily at midnight
     */
    daily(name: string, handler: () => Promise<void>): void {
        schedule(name, '0 0 * * *', handler);
    },

    /**
     * Run daily at a specific time
     */
    dailyAt(name: string, hour: number, minute: number, handler: () => Promise<void>): void {
        schedule(name, `${minute} ${hour} * * *`, handler);
    },

    /**
     * Run weekly on Sunday at midnight
     */
    weekly(name: string, handler: () => Promise<void>): void {
        schedule(name, '0 0 * * 0', handler);
    },

    /**
     * Run a custom cron expression
     */
    cron(name: string, expression: string, handler: () => Promise<void>): void {
        schedule(name, expression, handler);
    },
};

/**
 * Start the scheduler (checks every minute)
 */
export function startScheduler(): void {
    if (isRunning) return;

    isRunning = true;
    console.log('[SCHEDULER] Started');

    // Run immediately and then every minute
    runScheduledTasks();
    schedulerInterval = setInterval(runScheduledTasks, 60000);
}

/**
 * Stop the scheduler
 */
export function stopScheduler(): void {
    if (schedulerInterval) {
        clearInterval(schedulerInterval);
        schedulerInterval = null;
    }
    isRunning = false;
    console.log('[SCHEDULER] Stopped');
}

/**
 * Run all due tasks
 */
async function runScheduledTasks(): Promise<void> {
    const now = new Date();

    for (const task of tasks) {
        if (shouldRunNow(task.cronExpression)) {
            // Prevent running twice in the same minute
            if (task.lastRun && now.getMinutes() === task.lastRun.getMinutes() &&
                now.getHours() === task.lastRun.getHours()) {
                continue;
            }

            task.lastRun = now;
            console.log(`[SCHEDULER] Running task: ${task.name}`);

            try {
                await task.handler();
            } catch (error) {
                console.error(`[SCHEDULER] Task "${task.name}" failed:`, error);
            }
        }
    }
}

/**
 * Get registered tasks (for debugging)
 */
export function getScheduledTasks(): readonly ScheduledTask[] {
    return tasks;
}
