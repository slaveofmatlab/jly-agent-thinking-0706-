import Redis from "ioredis";

interface CacheItem {
  value: string;
  expireAt: number;
}

const memoryCache = new Map<string, CacheItem>();

export class Cache {
  private client: Redis | null = null;
  private ttl: number;

  constructor(ttl = 60 * 30) {
    this.ttl = ttl;

    const redisUrl = process.env.REDIS_URL || '';
    if (redisUrl) {
      // 快速失败, 不等待重试 , 以便fallback 发生作用  
      this.client = new Redis(redisUrl, {
        connectTimeout: 1000,
        commandTimeout: 1000,
        retryStrategy: () => null,
        maxRetriesPerRequest: 1,
      });

      this.client.on('error', (error) => {
        // 测试环境打印错误信息
        if (process.env.NODE_ENV === 'development') {
          // console.error('Redis错误:', error);
        }
        // 生产环境静默处理
      });
    }
  }

  async get(key: string) {
    // 最差的情况, 从内存读取
    let fallback = () => {
      const item = memoryCache.get(key);
      if (!item) return null;

      if (Date.now() < item.expireAt) {
        return item.value;
      } else {
        // 过期了，删除
        memoryCache.delete(key);
        return null;
      }
    }
    if (!this.client) return fallback();
    try {
      const value = await this.client.get(key);
      return value;
    } catch (error) {
      return fallback();
    }
  }
  async set(key: string, value: string) {
    let fallback = () => {
      const expireAt = Date.now() + this.ttl * 1000;
      memoryCache.set(key, { value, expireAt });
    }

    if (!this.client) return fallback();
    try {
      await this.client.set(key, value, "EX", this.ttl);
    } catch (error) {
      return fallback();
    }
  }

  async del(key: string): Promise<void> {
    let fallback = () => {
      memoryCache.delete(key);
    }
    if (!this.client) return fallback();

    try {
      // 尝试删除 Redis 中的 key
      await this.client.del(key);
    } catch (error) {

    } finally {
      // 无论 Redis 是否成功，都删除内存缓存
      fallback();
    }
  }


  getCacheMethod<T, R>(prefix: string, Query?: (param?: T) => Promise<R>, FallBack?: (param?: T) => Promise<R>) {
    return async (param?: T) => {
      const key = `${prefix}:${JSON.stringify(param)}`;
      const cached = await this.get(key);
      if (cached) return JSON.parse(cached);
      const data = (await Query?.(param)) || (await FallBack?.(param));
      if (data) {
        await this.set(key, JSON.stringify(data));
      }
      return data;
    }
  }
}

export const fastCache = new Cache(60 * 5);
export const slowCache = new Cache(60 * 30);
export const dayCache = new Cache(60 * 1440);
export const dataCache = new Cache(60 * 1440 * 7);
