type RateLimitBucket = {
  attempts: number[]
}

export type RateLimitResult = {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __routeBridgeRateLimits?: Map<string, RateLimitBucket>
}

function getStore(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.__routeBridgeRateLimits) {
    globalForRateLimit.__routeBridgeRateLimits = new Map<string, RateLimitBucket>()
  }
  return globalForRateLimit.__routeBridgeRateLimits
}

export function extractClientIp(headerLookup: { get(name: string): string | null }): string {
  const forwarded = headerLookup.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = headerLookup.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'local-client'
}

export function consumeRateLimit(
  namespace: string,
  key: string,
  maxAttempts: number,
  windowMs: number,
): RateLimitResult {
  const store = getStore()
  const now = Date.now()
  const cutoff = now - windowMs
  const compositeKey = `${namespace}:${key}`

  const bucket = store.get(compositeKey) ?? { attempts: [] }
  bucket.attempts = bucket.attempts.filter((timestamp) => timestamp > cutoff)

  if (bucket.attempts.length >= maxAttempts) {
    const oldest = bucket.attempts[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    store.set(compositeKey, bucket)
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    }
  }

  bucket.attempts.push(now)
  store.set(compositeKey, bucket)

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - bucket.attempts.length),
    retryAfterSeconds: 0,
  }
}

export function resetRateLimit(namespace: string, key: string) {
  getStore().delete(`${namespace}:${key}`)
}
