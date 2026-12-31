import { appendRow, createLocalId, nowIso, rows, type LocalDatabase, type LocalRow } from './store'

export function addNotification(database: LocalDatabase, recipientUserId: string, type: string, title: string, message: string, data: LocalRow = {}) {
  appendRow(database, 'notifications', { id: createLocalId(), recipient_user_id: recipientUserId, notification_type: type, title, message, data, read_at: null, created_at: nowIso() })
}

export function addStudentNotifications(database: LocalDatabase, studentUserId: string, type: string, title: string, message: string, data: LocalRow = {}) {
  addNotification(database, studentUserId, type, title, message, data)
  rows(database, 'parents').filter((parent) => parent.student_user_id === studentUserId).forEach((parent) => addNotification(database, parent.user_id, type, title, message, data))
}

export function addCollegeNotifications(database: LocalDatabase, collegeId: string | null | undefined, type: string, title: string, message: string, data: LocalRow = {}) {
  rows(database, 'users').filter((user) => user.role === 'college_admin' && user.is_active && user.college_id === collegeId).forEach((user) => addNotification(database, user.id, type, title, message, data))
}
