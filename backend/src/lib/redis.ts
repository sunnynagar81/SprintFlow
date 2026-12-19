import Redis from 'ioredis';

const url = process.env.REDIS_URL ?? 'redis://localhost:6379';

// Fail fast: if Redis is down, commands error immediately and the app falls back to PostgreSQL.
export const redis = new Redis(url, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});

let warned = false;
redis.on('error', (err) => {
  if (!warned) {
    console.warn(`Redis unavailable, running without cache: ${err.message}`);
    warned = true;
  }
});
redis.on('ready', () => {
  warned = false;
  console.log('Redis connected');
});

const TTL_SECONDS = 60;

export const cacheKeys = {
  projectTasks: (projectId: string) => `project:${projectId}:tasks`,
  workspaceProjects: (workspaceId: string) => `workspace:${workspaceId}:projects`,
};

// Cache reads never throw. A miss or a Redis failure just means "go to the database".
export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(value), 'EX', TTL_SECONDS);
  } catch {
    // Caching is optional, so ignore write failures.
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  try {
    if (keys.length > 0) await redis.del(...keys);
  } catch {
    // If invalidation fails, the entry still expires after TTL_SECONDS.
  }
}

export async function redisStatus(): Promise<'up' | 'down'> {
  try {
    return (await redis.ping()) === 'PONG' ? 'up' : 'down';
  } catch {
    return 'down';
  }
}