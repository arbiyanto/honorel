/**
 * Pulse Controller
 * Serves the dashboard and API
 */

import { Hono } from 'hono';
import { Pulse } from './PulseManager';
import { getDashboardHtml } from './dashboard-html';
import { queue } from '../queue';
import { RedisQueueDriver } from '../queue/drivers/RedisDriver';

export const pulseRoutes = new Hono();

// Dashboard HTML
pulseRoutes.get('/', (c) => {
    if (!Pulse.isEnabled()) {
        return c.text('Pulse is disabled', 404);
    }
    const html = getDashboardHtml({ path: Pulse.getConfig().path });
    return c.html(html);
});

// JSON Stats API
pulseRoutes.get('/stats', async (c) => {
    if (!Pulse.isEnabled()) return c.json({}, 404);

    const stats = await Pulse.storage().getStats();

    // Calculate simple rate (requests in last minute)
    // This assumes storage might not give us rate directly, so we infer or storage does it
    // For now, let's assume getStats returns raw counts/lists

    // Fetch Queue Stats
    const queues = [];
    try {
        const driver = queue.getDriver();
        // Check if driver is RedisQueueDriver (or supports getQueueStats)
        if (driver instanceof RedisQueueDriver) {
            // We might need to know which queues exist. 
            // Often "default" is the main one. 
            // A robust solution would track active queues. 
            // For now, let's check 'default'.
            const qStats = await driver.getQueueStats();
            queues.push({ name: 'default', ...qStats });
        }
    } catch (e) {
        // Queue might not be configured
    }

    return c.json({
        ...stats,
        queues, // Add queue stats to response
    });
});
