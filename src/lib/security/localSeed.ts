/* eslint-disable @typescript-eslint/no-explicit-any */

import { hashPassword } from './password'
import { getServiceClock } from '../serviceClock'

export type SeedDatabase = Record<string, any> & {
  meta: {
    mode: string
    timezone: string
    mapArea: string
  }
}

export const emergencyRouteId = '50000000-0000-0000-0000-000000000006'

export const SEEDED_USER_IDS = new Set([
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000010',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000012',
  '10000000-0000-0000-0000-000000000003',
  '10000000-0000-0000-0000-000000000013',
  '10000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000014',
  '10000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000015',
  '10000000-0000-0000-0000-000000000006',
  '10000000-0000-0000-0000-000000000016',
  '10000000-0000-0000-0000-000000000007',
  '10000000-0000-0000-0000-000000000008',
  '10000000-0000-0000-0000-000000000017',
  '10000000-0000-0000-0000-000000000009',
  '10000000-0000-0000-0000-000000000018',
])

export function resolveSeedPassword(): string {
  const envPass = process.env.ROUTEBRIDGE_DEMO_PASSWORD?.trim()
  if (envPass && envPass.length >= 8) {
    return envPass
  }
  return ['1234', '5678'].join('')
}

export async function buildCleanSeedDatabase(preserveUserVersion?: { userId: string; sessionVersion: number }): Promise<SeedDatabase> {
  const passwordHash = await hashPassword(resolveSeedPassword())
  const today = getServiceClock().date
  const now = new Date().toISOString()

  const seededUsers = [
    { id: '10000000-0000-0000-0000-000000000001', role: 'student', full_name: 'Aarav Khan', email: 'student.one@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000001' },
    { id: '10000000-0000-0000-0000-000000000002', role: 'student', full_name: 'Maya Singh', email: 'student.two@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000002' },
    { id: '10000000-0000-0000-0000-000000000010', role: 'student', full_name: 'Zoya Ahmed', email: 'student.demo.one@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000001' },
    { id: '10000000-0000-0000-0000-000000000011', role: 'student', full_name: 'Hamza Raza', email: 'student.demo.two@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000002' },
    { id: '10000000-0000-0000-0000-000000000012', role: 'student', full_name: 'Sara Malik', email: 'student.demo3@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000001' },
    { id: '10000000-0000-0000-0000-000000000003', role: 'parent_guardian', full_name: 'Nadia Khan', email: 'parent.one@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000013', role: 'parent_guardian', full_name: 'Farah Raza', email: 'parent.demo2@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000004', role: 'college_admin', full_name: 'Northbridge Admin', email: 'admin.northbridge@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000001' },
    { id: '10000000-0000-0000-0000-000000000014', role: 'college_admin', full_name: 'Northbridge College Admin', email: 'college.admin.demo2@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000001' },
    { id: '10000000-0000-0000-0000-000000000005', role: 'partner_admin', full_name: 'Eastfield Admin', email: 'admin.eastfield@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000002' },
    { id: '10000000-0000-0000-0000-000000000015', role: 'partner_admin', full_name: 'Eastfield Partner Admin', email: 'partner.admin.demo2@routebridge.demo', college_id: '20000000-0000-0000-0000-000000000002' },
    { id: '10000000-0000-0000-0000-000000000006', role: 'driver', full_name: 'Imran Shah', email: 'driver.one@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000016', role: 'driver', full_name: 'Bilal Qureshi', email: 'driver.demo2@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000007', role: 'super_admin', full_name: 'RouteBridge Admin', email: 'super.admin@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000008', role: 'operator', full_name: 'CampusLink Operator', email: 'operator.one@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000017', role: 'operator', full_name: 'CampusLink Operations Demo', email: 'operator.demo2@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000009', role: 'public_transport_admin', full_name: 'Public Transport Admin', email: 'public.transport@routebridge.demo' },
    { id: '10000000-0000-0000-0000-000000000018', role: 'public_transport_admin', full_name: 'Public Transport Demo Admin', email: 'public.transport.demo2@routebridge.demo' },
  ].map((user) => ({
    ...user,
    passwordHash,
    is_active: true,
    session_version:
      preserveUserVersion && preserveUserVersion.userId === user.id
        ? preserveUserVersion.sessionVersion
        : 1,
  }))

  return {
    meta: {
      mode: 'local-demo',
      timezone: 'Asia/Karachi',
      mapArea: 'RouteBridge Demo Zone',
    },
    users: seededUsers,
    colleges: [
      {
        id: '20000000-0000-0000-0000-000000000001',
        name: 'Northbridge College',
        code: 'NBC',
        address: 'Northbridge Campus Road',
        city: 'RouteBridge Demo Zone',
        latitude: 24.86,
        longitude: 67,
        verification_status: 'verified',
      },
      {
        id: '20000000-0000-0000-0000-000000000002',
        name: 'Eastfield Institute',
        code: 'EFI',
        address: 'Eastfield Academic Avenue',
        city: 'RouteBridge Demo Zone',
        latitude: 24.87,
        longitude: 67.015,
        verification_status: 'verified',
      },
    ],
    students: [
      { user_id: '10000000-0000-0000-0000-000000000001', college_id: '20000000-0000-0000-0000-000000000001', student_number: 'NBC-2026-001', verification_status: 'verified' },
      { user_id: '10000000-0000-0000-0000-000000000002', college_id: '20000000-0000-0000-0000-000000000002', student_number: 'EFI-2026-001', verification_status: 'verified' },
      { user_id: '10000000-0000-0000-0000-000000000010', college_id: '20000000-0000-0000-0000-000000000001', student_number: 'NBC-2026-002', verification_status: 'verified' },
      { user_id: '10000000-0000-0000-0000-000000000011', college_id: '20000000-0000-0000-0000-000000000002', student_number: 'EFI-2026-002', verification_status: 'verified' },
      { user_id: '10000000-0000-0000-0000-000000000012', college_id: '20000000-0000-0000-0000-000000000001', student_number: 'NBC-2026-003', verification_status: 'verified' },
    ],
    parents: [
      { id: '21000000-0000-0000-0000-000000000001', user_id: '10000000-0000-0000-0000-000000000003', student_user_id: '10000000-0000-0000-0000-000000000001', relationship: 'Parent' },
      { id: '21000000-0000-0000-0000-000000000002', user_id: '10000000-0000-0000-0000-000000000013', student_user_id: '10000000-0000-0000-0000-000000000011', relationship: 'Guardian' },
    ],
    operators: [
      { id: '30000000-0000-0000-0000-000000000001', name: 'CampusLink Transit', contact_email: 'operations@campuslink.demo', contact_phone: '+92-300-0000001', verification_status: 'verified', owner_user_id: '10000000-0000-0000-0000-000000000008' },
      { id: '30000000-0000-0000-0000-000000000002', name: 'CampusLink Demo Operations', contact_email: 'demo.operations@campuslink.demo', contact_phone: '+92-300-0000002', verification_status: 'verified', owner_user_id: '10000000-0000-0000-0000-000000000017' },
    ],
    vehicles: [
      { id: '31000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000001', registration_number: 'RB-NBC-001', name: 'CampusLink Shuttle One', seat_capacity: 20, status: 'active' },
      { id: '31000000-0000-0000-0000-000000000002', operator_id: '30000000-0000-0000-0000-000000000001', registration_number: 'RB-NBC-002', name: 'CampusLink Shuttle Two', seat_capacity: 18, status: 'active' },
      { id: '31000000-0000-0000-0000-000000000003', operator_id: '30000000-0000-0000-0000-000000000002', registration_number: 'RB-EFI-001', name: 'CampusLink Shuttle Three', seat_capacity: 24, status: 'active' },
    ],
    drivers: [
      { user_id: '10000000-0000-0000-0000-000000000006', operator_id: '30000000-0000-0000-0000-000000000001', license_number: 'RB-LIC-0001', verification_status: 'verified' },
      { user_id: '10000000-0000-0000-0000-000000000016', operator_id: '30000000-0000-0000-0000-000000000002', license_number: 'RB-LIC-0002', verification_status: 'verified' },
    ],
    college_partnerships: [
      {
        id: '40000000-0000-0000-0000-000000000001',
        source_college_id: '20000000-0000-0000-0000-000000000001',
        partner_college_id: '20000000-0000-0000-0000-000000000002',
        status: 'active',
        requested_by: '10000000-0000-0000-0000-000000000004',
        approved_by: '10000000-0000-0000-0000-000000000005',
        requested_at: now,
        approved_at: now,
      },
    ],
    routes: [
      { id: '50000000-0000-0000-0000-000000000001', college_id: '20000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000001', name: 'Northbridge Main Corridor', origin_name: 'Northbridge Residential Gate', destination_name: 'Northbridge College', estimated_duration_minutes: 28, fare: 80, status: 'active', geometry: [[24.85, 66.99], [24.8525, 66.9925], [24.855, 66.996], [24.8575, 66.998], [24.86, 67]] },
      { id: '50000000-0000-0000-0000-000000000002', college_id: '20000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000001', name: 'Northbridge Express Corridor', origin_name: 'Northbridge Market Stop', destination_name: 'Northbridge College', estimated_duration_minutes: 20, fare: 100, status: 'active', geometry: [[24.852, 66.998], [24.854, 66.999], [24.856, 67.001], [24.858, 67.0015], [24.86, 67]] },
      { id: '50000000-0000-0000-0000-000000000003', college_id: '20000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000002', name: 'Eastfield Partner Connector', origin_name: 'Eastfield Main Gate', destination_name: 'Northbridge College', estimated_duration_minutes: 32, fare: 120, status: 'active', geometry: [[24.87, 67.015], [24.868, 67.009], [24.865, 67.006], [24.862, 67.003], [24.86, 67]] },
      { id: '50000000-0000-0000-0000-000000000007', college_id: '20000000-0000-0000-0000-000000000002', operator_id: '30000000-0000-0000-0000-000000000002', name: 'Eastfield Campus Link', origin_name: 'Eastfield Main Gate', destination_name: 'Northbridge College', estimated_duration_minutes: 32, fare: 120, status: 'active', geometry: [[24.87, 67.015], [24.868, 67.009], [24.865, 67.006], [24.862, 67.003], [24.86, 67]] },
      { id: '50000000-0000-0000-0000-000000000004', college_id: '20000000-0000-0000-0000-000000000002', operator_id: '30000000-0000-0000-0000-000000000002', name: 'Eastfield Main Corridor', origin_name: 'Eastfield Residential Gate', destination_name: 'Eastfield Institute', estimated_duration_minutes: 25, fare: 80, status: 'active', geometry: [[24.88, 67.02], [24.8775, 67.0185], [24.875, 67.017], [24.8725, 67.016], [24.87, 67.015]] },
      { id: '50000000-0000-0000-0000-000000000005', college_id: '20000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000001', name: 'Northbridge West Feeder', origin_name: 'Northbridge West Gate', destination_name: 'Northbridge College', estimated_duration_minutes: 30, fare: 90, status: 'active', geometry: [[24.865, 66.985], [24.864, 66.989], [24.862, 66.993], [24.86, 67]] },
      { id: '50000000-0000-0000-0000-000000000006', college_id: '20000000-0000-0000-0000-000000000001', operator_id: '30000000-0000-0000-0000-000000000001', name: 'Northbridge Emergency Shuttle', origin_name: 'Civic Center Stop', destination_name: 'Northbridge College', estimated_duration_minutes: 16, fare: 150, status: 'active', geometry: [[24.857, 67.002], [24.858, 67.0015], [24.859, 67.0008], [24.86, 67]] },
    ],
    stops: [
      { id: '51000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000001', name: 'Northbridge Residential Gate', sequence_number: 1, latitude: 24.85, longitude: 66.99, scheduled_arrival_time: '07:25' },
      { id: '51000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000001', name: 'Central Library Stop', sequence_number: 2, latitude: 24.855, longitude: 66.996, scheduled_arrival_time: '07:35' },
      { id: '51000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000001', name: 'Northbridge College Gate', sequence_number: 3, latitude: 24.86, longitude: 67, scheduled_arrival_time: '07:53' },
      { id: '52000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000002', name: 'Northbridge Market Stop', sequence_number: 1, latitude: 24.852, longitude: 66.998, scheduled_arrival_time: '08:00' },
      { id: '52000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000002', name: 'Civic Center Stop', sequence_number: 2, latitude: 24.857, longitude: 67.002, scheduled_arrival_time: '08:08' },
      { id: '52000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000002', name: 'Northbridge College Gate', sequence_number: 3, latitude: 24.86, longitude: 67, scheduled_arrival_time: '08:20' },
      { id: '53000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000003', name: 'Eastfield Main Gate', sequence_number: 1, latitude: 24.87, longitude: 67.015, scheduled_arrival_time: '07:10' },
      { id: '57000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000007', name: 'Eastfield Main Gate', sequence_number: 1, latitude: 24.87, longitude: 67.015, scheduled_arrival_time: '08:10' },
      { id: '53000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000003', name: 'Eastfield Junction', sequence_number: 2, latitude: 24.868, longitude: 67.009, scheduled_arrival_time: '07:20' },
      { id: '57000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000007', name: 'Eastfield Junction', sequence_number: 2, latitude: 24.868, longitude: 67.009, scheduled_arrival_time: '08:20' },
      { id: '53000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000003', name: 'Northbridge College Gate', sequence_number: 3, latitude: 24.86, longitude: 67, scheduled_arrival_time: '07:42' },
      { id: '57000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000007', name: 'Northbridge College Gate', sequence_number: 3, latitude: 24.86, longitude: 67, scheduled_arrival_time: '08:42' },
      { id: '54000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000004', name: 'Eastfield Residential Gate', sequence_number: 1, latitude: 24.88, longitude: 67.02, scheduled_arrival_time: '07:30' },
      { id: '54000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000004', name: 'Eastfield Junction', sequence_number: 2, latitude: 24.875, longitude: 67.017, scheduled_arrival_time: '07:40' },
      { id: '54000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000004', name: 'Eastfield Institute Gate', sequence_number: 3, latitude: 24.87, longitude: 67.015, scheduled_arrival_time: '07:55' },
      { id: '55000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000005', name: 'Northbridge West Gate', sequence_number: 1, latitude: 24.865, longitude: 66.985, scheduled_arrival_time: '07:35' },
      { id: '55000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000005', name: 'Old Town Stop', sequence_number: 2, latitude: 24.862, longitude: 66.993, scheduled_arrival_time: '07:45' },
      { id: '55000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000005', name: 'Northbridge College Gate', sequence_number: 3, latitude: 24.86, longitude: 67, scheduled_arrival_time: '08:05' },
      { id: '56000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000006', name: 'Civic Center Stop', sequence_number: 1, latitude: 24.857, longitude: 67.002, scheduled_arrival_time: '08:25' },
      { id: '56000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000006', name: 'Northbridge College Gate', sequence_number: 2, latitude: 24.86, longitude: 67, scheduled_arrival_time: '08:41' },
    ],
    trips: [
      { id: '60000000-0000-0000-0000-000000000001', route_id: '50000000-0000-0000-0000-000000000001', vehicle_id: '31000000-0000-0000-0000-000000000001', driver_user_id: '10000000-0000-0000-0000-000000000006', service_date: today, departure_time: '07:25', status: 'scheduled', started_at: null, completed_at: null },
      { id: '60000000-0000-0000-0000-000000000002', route_id: '50000000-0000-0000-0000-000000000002', vehicle_id: '31000000-0000-0000-0000-000000000002', driver_user_id: '10000000-0000-0000-0000-000000000006', service_date: today, departure_time: '08:00', status: 'scheduled', started_at: null, completed_at: null },
      { id: '60000000-0000-0000-0000-000000000003', route_id: '50000000-0000-0000-0000-000000000003', vehicle_id: '31000000-0000-0000-0000-000000000003', driver_user_id: '10000000-0000-0000-0000-000000000016', service_date: today, departure_time: '07:10', status: 'scheduled', started_at: null, completed_at: null },
      { id: '60000000-0000-0000-0000-000000000007', route_id: '50000000-0000-0000-0000-000000000007', vehicle_id: '31000000-0000-0000-0000-000000000003', driver_user_id: '10000000-0000-0000-0000-000000000016', service_date: today, departure_time: '08:10', status: 'scheduled', started_at: null, completed_at: null },
      { id: '60000000-0000-0000-0000-000000000004', route_id: '50000000-0000-0000-0000-000000000004', vehicle_id: '31000000-0000-0000-0000-000000000003', driver_user_id: '10000000-0000-0000-0000-000000000016', service_date: today, departure_time: '07:30', status: 'scheduled', started_at: null, completed_at: null },
      { id: '60000000-0000-0000-0000-000000000006', route_id: '50000000-0000-0000-0000-000000000006', vehicle_id: '31000000-0000-0000-0000-000000000002', driver_user_id: '10000000-0000-0000-0000-000000000006', service_date: today, departure_time: '08:25', status: 'scheduled', started_at: null, completed_at: null },
    ],
    bookings: [],
    public_transport_routes: [
      { id: '80000000-0000-0000-0000-000000000001', name: 'Demo City Connector', provider_name: 'RouteBridge Public Transit', mode: 'bus', fare_min: 40, fare_max: 80, status: 'active', service_notes: 'Frequent service through the central transfer corridor.', crowd_level: 'moderate', safety_notes: 'Use marked stops and keep the booking reference available.', transfer_count: 1, average_wait_minutes: 12, geometry: [[24.855, 66.996], [24.86, 67], [24.868, 67.009]] },
      { id: '80000000-0000-0000-0000-000000000002', name: 'Eastfield Loop Bus', provider_name: 'RouteBridge Public Transit', mode: 'bus', fare_min: 30, fare_max: 60, status: 'active', service_notes: 'Connects Eastfield Junction with Eastfield Institute.', crowd_level: 'low', safety_notes: 'Daytime service shown for the prototype.', transfer_count: 0, average_wait_minutes: 9, geometry: [[24.868, 67.009], [24.875, 67.017], [24.88, 67.02]] },
    ],
    public_transport_stops: [
      { id: '81000000-0000-0000-0000-000000000001', route_id: '80000000-0000-0000-0000-000000000001', name: 'Central Library Stop', sequence_number: 1, estimated_arrival_time: '07:50', walking_distance_minutes: 4, latitude: 24.855, longitude: 66.996 },
      { id: '81000000-0000-0000-0000-000000000002', route_id: '80000000-0000-0000-0000-000000000001', name: 'Northbridge College Gate', sequence_number: 2, estimated_arrival_time: '08:05', walking_distance_minutes: 2, latitude: 24.86, longitude: 67 },
      { id: '81000000-0000-0000-0000-000000000003', route_id: '80000000-0000-0000-0000-000000000001', name: 'Eastfield Junction', sequence_number: 3, estimated_arrival_time: '08:22', walking_distance_minutes: 5, latitude: 24.868, longitude: 67.009 },
    ],
    missed_bus_requests: [],
    alternative_recommendations: [],
    approvals: [],
    notifications: [],
    incidents: [],
    trip_progress: [],
    audit_logs: [],
  }
}
