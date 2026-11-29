/**
 * @fileoverview Bounded-capacity LRU cache with per-entry TTL expiration.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * In-memory cache bounded to a maximum key count with LRU eviction and TTL expiry.
 */
export class BoundedLruCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  /**
   * @param ttlMs Default entry lifetime in milliseconds.
   * @param maxEntries Maximum concurrent keys retained before oldest-key eviction.
   */
  constructor(ttlMs = 10 * 60 * 1000, maxEntries = 200) {
    this.ttlMs = ttlMs;
    this.maxEntries = Math.max(1, maxEntries);
  }

  /**
   * Retrieves a non-expired cached value and promotes the key to most-recently used.
   *
   * @param key Cache lookup identifier.
   * @returns Stored value when fresh, otherwise null.
   */
  get(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /**
   * Stores or refreshes a cache entry, evicting the least-recently-used key when full.
   *
   * @param key Cache identifier.
   * @param value Payload to cache.
   * @param customTtlMs Optional per-entry TTL override in milliseconds.
   */
  set(key: string, value: T, customTtlMs?: number): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    const ttl = customTtlMs ?? this.ttlMs;
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl,
    });
  }

  /** Number of active keys currently held in the cache. */
  get size(): number {
    return this.store.size;
  }

  /** Clears all cached entries immediately. */
  clear(): void {
    this.store.clear();
  }
}
