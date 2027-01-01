import { addNotification } from './notifications'
import { appendRow, createLocalId, nowIso, rows, writeLocalDatabase, type LocalDatabase, type LocalRow } from './store'

import { partnershipStatus } from './partnershipRules'

interface PartnershipInput {
  source_id?: string
  partner_id?: string
  partnership_id?: string
  decision?: string
}

export async function handlePartnership(
  database: LocalDatabase,
  currentUser: LocalRow,
  name: 'request_partnership' | 'decide_partnership',
  args: PartnershipInput,
) {
  const now = nowIso()
  const currentUserId = currentUser.id
  const failure = (message: string) => ({ data: null, error: { message } })

  if (name === 'request_partnership') {
    if (!['college_admin', 'super_admin'].includes(currentUser.role)) {
      return failure('Only a college admin or super admin can request partnerships')
    }
    const sourceId = currentUser.role === 'college_admin' ? currentUser.college_id : args.source_id
    const partnerId = args.partner_id
    if (!sourceId || !partnerId || sourceId === partnerId) {
      return failure('Select a valid partner college')
    }
    const partnerCollege = rows(database, 'colleges').find(
      (item) => item.id === partnerId && item.verification_status === 'verified',
    )
    if (!partnerCollege) return failure('Partner college must be verified')
    const duplicate = rows(database, 'college_partnerships').find(
      (item) =>
        ['requested', 'pending', 'active'].includes(item.status) &&
        [item.source_college_id, item.partner_college_id].includes(sourceId) &&
        [item.source_college_id, item.partner_college_id].includes(partnerId),
    )
    if (duplicate) return failure('A partnership between these colleges already exists')

    const partnershipId = createLocalId()
    appendRow(database, 'college_partnerships', {
      id: partnershipId,
      source_college_id: sourceId,
      partner_college_id: partnerId,
      status: 'requested',
      requested_by: currentUserId,
      approved_by: null,
      requested_at: now,
      approved_at: null,
    })
    rows(database, 'users')
      .filter((user) => ['partner_admin', 'college_admin'].includes(user.role) && user.is_active && user.college_id === partnerId)
      .forEach((user) => addNotification(database, user.id, 'partnership_requested', 'Partnership request', 'A college partnership request needs your review.', { partnershipId }))
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'decide_partnership') {
    if (!['college_admin', 'partner_admin', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized partnership decision')
    }
    const item = rows(database, 'college_partnerships').find((row) => row.id === args.partnership_id)
    if (!item) return failure('Partnership not found')

    const status = partnershipStatus(args.decision)
    if (!status) return failure('Unknown partnership decision')
    if (currentUser.role !== 'super_admin') {
      const involved = [item.source_college_id, item.partner_college_id].includes(currentUser.college_id)
      if (!involved) return failure('Partnership is outside your college scope')
      if (['requested', 'pending'].includes(item.status) && ['active', 'rejected'].includes(status)) {
        if (item.requested_by === currentUserId || currentUser.college_id !== item.partner_college_id) {
          return failure('Only the receiving partner college can approve or reject this request')
        }
      }
    }

    item.status = status
    item.approved_by = currentUserId
    if (status === 'active') item.approved_at = now
    rows(database, 'users')
      .filter((user) => ['college_admin', 'partner_admin'].includes(user.role) && user.is_active && [item.source_college_id, item.partner_college_id].includes(user.college_id))
      .forEach((user) => addNotification(database, user.id, 'partnership_updated', 'Partnership updated', `The college partnership is now ${item.status}.`, { partnershipId: item.id }))
    appendRow(database, 'audit_logs', { id: createLocalId(), actor_id: currentUserId, action: `partnership_${item.status}`, entity_type: 'college_partnership', entity_id: item.id, metadata: {}, created_at: now })
    await writeLocalDatabase(database)
    return { data: item.status, error: null }
  }
}
