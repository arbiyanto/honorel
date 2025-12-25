/**
 * Memory Storage for Pulse
 * Suitable for local development
 */

import type { PulseStorage, PulseRequest, PulseException, PulseSystemStats } from '../types';
import { uuid } from '../../support/crypto';

export class MemoryPulseStorage implements PulseStorage {
    private requests: PulseRequest[] = [];
    private slowRoutes: PulseRequest[] = [];
    private exceptions: Map<string, PulseException> = new Map();
    private systemStats: PulseSystemStats[] = [];

    private readonly limits = {
        requests: 1000,
        slowRoutes: 100,
        exceptions: 50,
        system: 60, // 1 hour of minute-snapshots
    };

    async recordRequest(request: PulseRequest): Promise<void> {
        this.requests.unshift(request);
        if (this.requests.length > this.limits.requests) {
            this.requests.pop();
        }
    }

    async recordSlowRoute(request: PulseRequest): Promise<void> {
        this.slowRoutes.unshift(request);
        if (this.slowRoutes.length > this.limits.slowRoutes) {
            this.slowRoutes.pop();
        }
    }

    async recordException(data: Omit<PulseException, 'id' | 'count' | 'firstSeen' | 'lastSeen'>): Promise<void> {
        const key = `${data.message}:${data.location}`;
        const existing = this.exceptions.get(key);

        if (existing) {
            existing.count++;
            existing.lastSeen = Date.now();
            existing.request = data.request; // Update with latest context
        } else {
            const exception: PulseException = {
                ...data,
                id: uuid(),
                count: 1,
                firstSeen: Date.now(),
                lastSeen: Date.now(),
            };

            // Map preserves insertion order, but we want most recent first in UI usually.
            // For simple memory storage, we'll just handle it.
            this.exceptions.set(key, exception);

            if (this.exceptions.size > this.limits.exceptions) {
                const firstKey = this.exceptions.keys().next().value;
                if (firstKey) this.exceptions.delete(firstKey);
            }
        }
    }

    async recordSystemStats(stats: PulseSystemStats): Promise<void> {
        this.systemStats.unshift(stats);
        if (this.systemStats.length > this.limits.system) {
            this.systemStats.pop();
        }
    }

    async getStats() {
        return {
            requests: {
                total: this.requests.length,
                slow: this.slowRoutes.length,
            },
            slowRoutes: [...this.slowRoutes],
            exceptions: Array.from(this.exceptions.values()).sort((a, b) => b.lastSeen - a.lastSeen),
            system: [...this.systemStats],
        };
    }

    async trim(): Promise<void> {
        // Already trimmed on insert for Memory driver
    }
}
