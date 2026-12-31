export type DemoAccount = {
  id: string
  role: string
  roleLabel: string
  name: string
  email: string
  workspacePath: string
  summary: string
  highlights: string[]
}

export const demoAccounts: DemoAccount[] = [
  {
    id: 'student',
    role: 'student',
    roleLabel: 'Student',
    name: 'Aarav Khan',
    email: 'student.one@routebridge.demo',
    workspacePath: '/dashboard',
    summary: 'Verified Northbridge College student with regular shuttle, missed-bus rescue, and booking history.',
    highlights: [
      'Regular shuttle status & seat availability',
      'Same-college, partner, emergency & public fallback',
    ],
  },
  {
    id: 'driver',
    role: 'driver',
    roleLabel: 'Driver',
    name: 'Imran Shah',
    email: 'driver.one@routebridge.demo',
    workspacePath: '/driver',
    summary: 'Verified shuttle driver managing today’s active trip, boarding manifest, and delay updates.',
    highlights: [
      'Start & complete scheduled shuttle trips',
      'Mark passengers boarded, completed, or no-show',
    ],
  },
  {
    id: 'operator',
    role: 'operator',
    roleLabel: 'Operator',
    name: 'CampusLink Operator',
    email: 'operator.one@routebridge.demo',
    workspacePath: '/operator',
    summary: 'Verified transport operator coordinating shuttles, routes, stops, and incoming seat approvals.',
    highlights: [
      'Manage active fleet capacity & driver verification',
      'Review student seat requests & incident reports',
    ],
  },
  {
    id: 'college_admin',
    role: 'college_admin',
    roleLabel: 'College admin',
    name: 'Northbridge Admin',
    email: 'admin.northbridge@routebridge.demo',
    workspacePath: '/admin/college',
    summary: 'Northbridge College administrator verifying enrolled students, bookings, and emergency overrides.',
    highlights: [
      'Approve student accounts & emergency transport',
      'Control college partnerships & sharing rules',
    ],
  },
  {
    id: 'partner_admin',
    role: 'partner_admin',
    roleLabel: 'Partner admin',
    name: 'Eastfield Admin',
    email: 'admin.eastfield@routebridge.demo',
    workspacePath: '/admin/partner',
    summary: 'Eastfield Institute administrator reviewing cross-college transport partnerships and shared routes.',
    highlights: [
      'Approve or revoke partner-college sharing',
      'Monitor shared corridor trips & incidents',
    ],
  },
  {
    id: 'parent_guardian',
    role: 'parent_guardian',
    roleLabel: 'Parent / guardian',
    name: 'Nadia Khan',
    email: 'parent.one@routebridge.demo',
    workspacePath: '/parent',
    summary: 'Linked guardian following assigned shuttle trips, boarding alerts, and fallback approvals.',
    highlights: [
      'Track linked student’s approved shuttle trips',
      'Receive booking & boarding notifications',
    ],
  },
  {
    id: 'public_transport_admin',
    role: 'public_transport_admin',
    roleLabel: 'Public transit',
    name: 'Public Transport Admin',
    email: 'public.transport@routebridge.demo',
    workspacePath: '/admin/public-transport',
    summary: 'Maintains informational public transit routes, stops, fares, and crowd estimates for fallback.',
    highlights: [
      'Update public feeder routes & stop timetables',
      'Mark corridors active or unavailable cleanly',
    ],
  },
  {
    id: 'super_admin',
    role: 'super_admin',
    roleLabel: 'Super admin',
    name: 'RouteBridge Admin',
    email: 'super.admin@routebridge.demo',
    workspacePath: '/admin/system',
    summary: 'Platform administrator overseeing audit activity, incidents, system analytics, and demo reset.',
    highlights: [
      'Inspect system-wide audit logs & incidents',
      'Reset demo workspace state on demand',
    ],
  },
]
