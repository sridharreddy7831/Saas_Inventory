const Redis = require('ioredis');

let redis = null;
let redisAvailable = false;

const initRedis = () => {
    try {
        const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

        redis = new Redis(redisUrl, {
            password: process.env.REDIS_PASSWORD || undefined,
            maxRetriesPerRequest: 1,
            retryStrategy(times) {
                // Stop retrying after 1 attempt — don't spam the console
                if (times > 1) {
                    return null; // Stop reconnecting
                }
                return 500; // Retry once after 500ms
            },
            lazyConnect: true,
            enableOfflineQueue: false,
        });

        redis.on('connect', () => {
            redisAvailable = true;
            console.log('✅ Redis Connected Successfully');
        });

        redis.on('error', () => {
            // Silently ignore — we already logged once below if connect fails
        });

        // Try to connect once
        redis.connect().then(() => {
            redisAvailable = true;
        }).catch(() => {
            console.log('⚠️ Redis not available — running without cache (this is fine).');
            redis.disconnect();
            redis = null;
            redisAvailable = false;
        });
    } catch (err) {
        console.log('⚠️ Redis initialization failed — running without cache.');
        redis = null;
        redisAvailable = false;
    }
};

initRedis();

// Cache helper functions — all gracefully return null/void if Redis is off
const cacheGet = async (key) => {
    if (!redis || !redisAvailable) return null;
    try {
        const data = await redis.get(key);
        return data ? JSON.parse(data) : null;
    } catch {
        return null;
    }
};

const cacheSet = async (key, data, ttl = 300) => {
    if (!redis || !redisAvailable) return;
    try {
        await redis.set(key, JSON.stringify(data), 'EX', ttl);
    } catch {
        // Silently fail
    }
};

const cacheDel = async (key) => {
    if (!redis || !redisAvailable) return;
    try {
        await redis.del(key);
    } catch {
        // Silently fail
    }
};

const cacheDelPattern = async (pattern) => {
    if (!redis || !redisAvailable) return;
    try {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) {
            await redis.del(...keys);
        }
    } catch {
        // Silently fail
    }
};

module.exports = { redis, cacheGet, cacheSet, cacheDel, cacheDelPattern };
