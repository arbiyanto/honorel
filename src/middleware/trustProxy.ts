/**
 * Trusted Proxy Middleware
 * Properly extracts client IP from proxy headers when behind a reverse proxy
 */

import { createMiddleware } from 'hono/factory';

interface TrustProxyConfig {
    // Trusted proxy IPs or CIDR ranges
    trustedProxies?: string[];
    // Number of trusted proxies (alternative to specifying IPs)
    proxyCount?: number;
}

/**
 * Check if an IP is in a trusted range (simplified - supports exact match only)
 */
function isTrustedProxy(ip: string, trustedProxies: string[]): boolean {
    // Special values
    if (trustedProxies.includes('*') || trustedProxies.includes('loopback')) {
        if (trustedProxies.includes('loopback') && (ip === '127.0.0.1' || ip === '::1')) {
            return true;
        }
        if (trustedProxies.includes('*')) {
            return true;
        }
    }

    return trustedProxies.includes(ip);
}

/**
 * Parse X-Forwarded-For header and get the real client IP
 */
function getClientIPFromForwarded(forwardedFor: string, proxyCount?: number): string {
    const ips = forwardedFor.split(',').map(ip => ip.trim());

    if (proxyCount && proxyCount > 0) {
        // Get the IP that is `proxyCount` positions from the right
        const index = Math.max(0, ips.length - proxyCount);
        return ips[index];
    }

    // If no proxy count specified, return the leftmost (original client)
    return ips[0];
}

/**
 * Create trusted proxy middleware
 */
export function trustProxy(config: TrustProxyConfig = {}) {
    const { trustedProxies = ['127.0.0.1', '::1'], proxyCount } = config;

    return createMiddleware(async (c, next) => {
        // Get the raw connection IP
        const rawIP = (c.req.raw as unknown as { connection?: { remoteAddress?: string } })?.connection?.remoteAddress || 'unknown';

        // Check if request is from a trusted proxy
        const isTrusted = isTrustedProxy(rawIP, trustedProxies);

        let clientIP = rawIP;
        let protocol = c.req.url.startsWith('https') ? 'https' : 'http';

        if (isTrusted) {
            // Parse X-Forwarded-For
            const forwardedFor = c.req.header('X-Forwarded-For');
            if (forwardedFor) {
                clientIP = getClientIPFromForwarded(forwardedFor, proxyCount);
            }

            // Parse X-Real-IP (preferred by some proxies)
            const realIP = c.req.header('X-Real-IP');
            if (realIP && !forwardedFor) {
                clientIP = realIP;
            }

            // Parse X-Forwarded-Proto
            const forwardedProto = c.req.header('X-Forwarded-Proto');
            if (forwardedProto) {
                protocol = forwardedProto.toLowerCase();
            }
        }

        // Set computed values in context
        c.set('clientIP', clientIP);
        c.set('protocol', protocol);
        c.set('secure', protocol === 'https');

        return next();
    });
}

// Pre-configured for common scenarios
export const trustLocalProxy = trustProxy({ trustedProxies: ['127.0.0.1', '::1', 'loopback'] });
export const trustAllProxies = trustProxy({ trustedProxies: ['*'] });
export const trustSingleProxy = trustProxy({ proxyCount: 1 });

// Extend Hono context types
declare module 'hono' {
    interface ContextVariableMap {
        clientIP: string;
        protocol: string;
        secure: boolean;
    }
}
