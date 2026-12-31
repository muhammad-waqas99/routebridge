import test from 'node:test'
import assert from 'node:assert/strict'
import { allowsPartnerRoute, partnershipStatus } from '../src/lib/local/partnershipRules.ts'

test('only active, unexpired partnerships in the approved direction allow the requested route', () => {
  const link = { status: 'active', source_college_id: 'a', partner_college_id: 'b', allowed_route_ids: ['express'] }
  const now = Date.parse('2026-12-31T08:00Z')
  const allowed = (changes) => allowsPartnerRoute({ ...link, ...changes }, 'a', 'b', 'express', now)
  assert.equal(allowed({}), true)
  assert.equal(allowed({ allowed_route_ids: [] }), true)
  assert.equal(allowed({ status: 'inactive' }), false)
  assert.equal(allowed({ expires_at: '2026-12-31T08:00Z' }), false)
  assert.equal(allowed({ allowed_route_ids: ['local'] }), false)
  assert.equal(allowsPartnerRoute(link, 'b', 'a', 'express'), false)
})

test('partnership decisions use database statuses', () => {
  assert.deepEqual(['approve', 'suspend', 'reject', 'expire', 'unknown'].map(partnershipStatus),
    ['active', 'suspended', 'rejected', 'expired', null])
})
