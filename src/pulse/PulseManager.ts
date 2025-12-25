/**
 * Pulse Manager
 * The central point for monitoring
 */

import type { PulseConfig, PulseStorage, PulseRequest } from './types';
import { MemoryPulseStorage } from './storage/MemoryPulseStorage';

export class PulseManager {
    private config: PulseConfig;
    // private initialized: boolean = false;

    constructor() {
        this.config = {
            enabled: false,
            path: '/pulse',
            storage: new MemoryPulseStorage(), // Default
            recorders: {
                requests: true,
                exceptions: true,
                system: true,
            },
            thresholds: {
                slowRoute: 1000,
            },
            retain: {
                requests: 60,
                exceptions: 100,
            },
        };
    }

    configure(config: Partial<PulseConfig>): void {
        this.config = {
            ...this.config,
            ...config,
            // Recorders might be partial
            recorders: { ...this.config.recorders, ...(config.recorders || {}) },
            thresholds: { ...this.config.thresholds, ...(config.thresholds || {}) },
        };
        // this.initialized = true;

        if (this.config.enabled && this.config.recorders.system) {
            this.startSystemMonitor();
        }
    }

    getConfig(): PulseConfig {
        return this.config;
    }

    storage(): PulseStorage {
        return this.config.storage;
    }

    isEnabled(): boolean {
        return this.config.enabled;
    }

    /**
     * Record a request
     */
    async recordRequest(request: PulseRequest): Promise<void> {
        if (!this.config.enabled || !this.config.recorders.requests) return;

        await this.config.storage.recordRequest(request);

        if (request.duration >= this.config.thresholds.slowRoute) {
            await this.config.storage.recordSlowRoute(request);
        }
    }

    /**
     * Record an exception
     */
    async recordException(error: Error, request?: PulseRequest): Promise<void> {
        if (!this.config.enabled || !this.config.recorders.exceptions) return;

        // Parse error stack
        const stack = error.stack || '';
        // Simple location parser (first line of stack usually)
        const location = stack.split('\n')[1]?.trim() || 'Unknown';

        await this.config.storage.recordException({
            message: error.message,
            stack,
            location,
            request: request ? {
                method: request.method,
                path: request.path,
                user: request.user ? { id: request.user.id } : undefined,
            } : undefined,
        });
    }

    /**
     * Start system stats monitor
     */
    private startSystemMonitor() {
        // Bun specific? or Node compat?
        // Let's use simple logic for now. 
        setInterval(async () => {
            if (!this.config.enabled) return;

            const used = process.memoryUsage().heapUsed;
            const total = process.memoryUsage().heapTotal; // or rss

            await this.config.storage.recordSystemStats({
                cpu: 0, // Hard to get in pure JS without native modules, leaving as placeholder or use os.loadavg()
                memory: {
                    used: Math.round(used / 1024 / 1024), // MB
                    total: Math.round(total / 1024 / 1024),
                    percentage: Math.round((used / total) * 100),
                },
                timestamp: Date.now(),
            });

        }, 5000); // Every 5 seconds
    }
}

export const Pulse = new PulseManager();
