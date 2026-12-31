import test from 'node:test'
import assert from 'node:assert/strict'
import { isLocalDataMode } from '../src/lib/dataMode.ts'

test('production requires a configured backend and keeps local demo opt-in', () => {
  const original = process.env
  try {
    process.env = { NODE_ENV: 'development' }
    assert.equal(isLocalDataMode(), true)
    process.env.NODE_ENV = 'production'
    assert.throws(isLocalDataMode, /ROUTEBRIDGE_DATA_MODE/)
    process.env.ROUTEBRIDGE_DATA_MODE = 'local'
    process.env.ROUTEBRIDGE_SESSION_SECRET = 'short'
    assert.throws(isLocalDataMode, /session secret/)
    process.env.ROUTEBRIDGE_SESSION_SECRET = 'x'.repeat(32)
    assert.equal(isLocalDataMode(), true)
    process.env.ROUTEBRIDGE_DATA_MODE = 'supabase'
    assert.throws(isLocalDataMode, /project URL/)
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid'
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test'
    assert.equal(isLocalDataMode(), false)
  } finally {
    process.env = original
  }
})
