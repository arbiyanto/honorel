/**
 * Pulse Types
 */

export interface PulseConfig {
    enabled: boolean;
    path: string;
    storage: PulseStorage;
    recorders: {
        requests: boolean;
        exceptions: boolean;
        system: boolean;
    };
    thresholds: {
        slowRoute: number; // ms
    };
    retain: {
        requests: number; // minutes
        exceptions: number; // count
    };
}

export interface PulseMetric {
    timestamp: number;
    value: number;
    tags?: Record<string, string>;
}

export interface PulseRequest {
    id: string;
    method: string;
    path: string;
    duration: number;
    statusCode: number;
    timestamp: number;
    user?: { id: string; email?: string };
}

export interface PulseException {
    id: string;
    message: string;
    stack: string;
    location: string;
    count: number;
    firstSeen: number;
    lastSeen: number;
    request?: {
        method: string;
        path: string;
        user?: { id: string };
    };
}

export interface PulseSystemStats {
    cpu: number;
    memory: {
        used: number;
        total: number;
        percentage: number;
    };
    timestamp: number;
}

export interface PulseStorage {
    recordRequest(request: PulseRequest): Promise<void>;
    recordSlowRoute(request: PulseRequest): Promise<void>;
    recordException(exception: Omit<PulseException, 'id' | 'count' | 'firstSeen' | 'lastSeen'>): Promise<void>;
    recordSystemStats(stats: PulseSystemStats): Promise<void>;

    getStats(): Promise<{
        requests: {
            total: number;
            slow: number;
        };
        slowRoutes: PulseRequest[];
        exceptions: PulseException[];
        system: PulseSystemStats[];
    }>;

    trim(): Promise<void>;
}
