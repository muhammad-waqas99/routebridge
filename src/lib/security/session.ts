import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE_NAME = 'routebridge-local-session'
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 // 24 hours
export const SESSION_REFRESH_THRESHOLD_SECONDS = 60 * 60 * 6 // refresh when <= 6h left

export type LocalSessionPayload = {
  sub: string
  ver: number
  iat: number
  exp: number
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const globalForSecret = globalThis as typeof globalThis & { __routeBridgeDevSessionSecret?: string }

function getSessionSecret(): string {
  const configured = process.env.ROUTEBRIDGE_SESSION_SECRET?.trim()
  if (configured && configured.length >= 32) {
    return configured
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('ROUTEBRIDGE_SESSION_SECRET must be configured with at least 32 characters in production.')
  }

  if (!globalForSecret.__routeBridgeDevSessionSecret) {
    globalForSecret.__routeBridgeDevSessionSecret = randomBytes(32).toString('hex')
  }
  return globalForSecret.__routeBridgeDevSessionSecret
}

function signEncodedPayload(encodedPayload: string): string {
  return createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url')
}

export function createSignedSessionToken(userId: string, sessionVersion = 1): string {
  const nowSeconds = Math.floor(Date.now() / 1000)
  const payload: LocalSessionPayload = {
    sub: userId,
    ver: Number.isInteger(sessionVersion) && sessionVersion > 0 ? sessionVersion : 1,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_MAX_AGE_SECONDS,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signEncodedPayload(encodedPayload)
  return `${encodedPayload}.${signature}`
}

export function verifySignedSessionToken(token: string | undefined | null): LocalSessionPayload | null {
  if (!token || typeof token !== 'string') return null

  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encodedPayload, providedSignature] = parts
  if (!encodedPayload || !providedSignature) return null

  let expectedSignature: string
  try {
    expectedSignature = signEncodedPayload(encodedPayload)
  } catch {
    return null
  }

  const providedBuffer = Buffer.from(providedSignature, 'utf8')
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8')

  if (providedBuffer.length !== expectedBuffer.length) {
    return null
  }

  if (!timingSafeEqual(providedBuffer, expectedBuffer)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<LocalSessionPayload>
    if (
      typeof parsed.sub !== 'string' ||
      !UUID_PATTERN.test(parsed.sub) ||
      typeof parsed.ver !== 'number' ||
      !Number.isInteger(parsed.ver) ||
      parsed.ver < 1 ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null
    }

    const nowSeconds = Math.floor(Date.now() / 1000)
    if (parsed.exp <= nowSeconds) {
      return null
    }

    return parsed as LocalSessionPayload
  } catch {
    return null
  }
}

export function shouldRefreshSession(payload: LocalSessionPayload): boolean {
  const nowSeconds = Math.floor(Date.now() / 1000)
  return payload.exp - nowSeconds <= SESSION_REFRESH_THRESHOLD_SECONDS
}
