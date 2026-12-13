export type StatusKind = 'success' | 'warning' | 'pending' | 'info' | 'error' | 'rejected';

export interface StopMeta {
  title: string;
  headline: string;
  summary: string;
  bullets: string[];
  roles: string;
}

export interface ScreenSpec {
  roleLabel: string;
  title: string;
  rows: [string, string, StatusKind, string][];
  hasMap?: boolean;
}

export const STOPS: StopMeta[] = [
  {
    title: 'Start',
    headline: 'A missed bus should not end the journey',
    summary: 'RouteBridge gives students a controlled fallback.',
    bullets: ['Verified students', 'Approval-based booking', 'Visible to college and parents'],
    roles: 'Everyone',
  },
  {
    title: 'Problem',
    headline: 'Where the journey breaks',
    summary: 'Without RouteBridge nothing connects the student, the college and the transport.',
    bullets: ['Unclear alternatives', 'No college visibility', 'Parent uncertainty'],
    roles: 'Student · Parent',
  },
  {
    title: 'Verify',
    headline: 'Verified student access',
    summary: 'The student signs in and the account and college information are verified.',
    bullets: ['Student signs in', 'College information is verified', 'Unverified students do not get access'],
    roles: 'Student · College admin',
  },
  {
    title: 'Discover',
    headline: 'Approved routes only',
    summary: 'The student sees approved college routes with stops, schedules, vehicles, capacity and map information.',
    bullets: ['Approved college routes', 'Stops, schedules and vehicles', 'Capacity and map'],
    roles: 'Student',
  },
  {
    title: 'Request',
    headline: 'Missed-bus request',
    summary: 'The student submits a request. RouteBridge ranks the eligible fallback options.',
    bullets: ['Pickup stop and reason', 'Fixed fallback priority', 'Public transport is information only'],
    roles: 'Student',
  },
  {
    title: 'Approve',
    headline: 'Approval checkpoint',
    summary: 'A college admin or operator reviews the request and checks seat availability.',
    bullets: ['Reviewed by a person', 'Seat availability checked', 'Never auto-confirmed'],
    roles: 'College admin · Operator',
  },
  {
    title: 'Board',
    headline: 'Driver manifest',
    summary: 'The driver sees the approved passenger manifest and records boarding and no-shows.',
    bullets: ['Approved manifest only', 'Boarding, no-show and drop-off', 'Delay and incident reporting'],
    roles: 'Driver',
  },
  {
    title: 'Parent',
    headline: 'Parent visibility',
    summary: 'The linked parent or guardian monitors the student and receives updates.',
    bullets: ['Linked student status', 'Checkpoint trip progress', 'Notification timeline'],
    roles: 'Parent / guardian',
  },
  {
    title: 'Impact',
    headline: 'Clear outcomes',
    summary: 'Roles, routes and the college connect in one controlled workflow.',
    bullets: ['Fewer students stranded', 'Better college visibility', 'Safer fallback decisions'],
    roles: 'All roles',
  },
  {
    title: 'College',
    headline: 'Arrival',
    summary: 'The route completes at the college destination.',
    bullets: ['Coordinated arrival', 'Visible to everyone involved', 'Verified arrival record'],
    roles: 'Everyone',
  },
];

export const PROBLEMS: [string, string, StatusKind][] = [
  ['Missing the regular bus', 'Delays, route changes or confusion leave a student without a ride.', 'pending'],
  ['Unclear alternatives', 'Students cannot tell which other transport is trustworthy.', 'info'],
  ['No college visibility', 'The college has limited sight of student transport problems.', 'warning'],
  ['Parent uncertainty', 'Parents cannot easily see what is happening.', 'pending'],
  ['Operator and driver gaps', 'Operators and drivers do not share one workflow.', 'rejected'],
  ['Disconnected public information', 'Public options sit outside the college approval process.', 'error'],
];

export const FALLBACK_RANKING: [string, string][] = [
  ['Same-college transport', 'Approved routes of the student’s own college come first.'],
  ['Approved partner-college transport', 'Partner colleges with an active partnership.'],
  ['College emergency transport', 'Emergency transport arranged by the college.'],
  ['Public transport information', 'Information only — no ticket purchase.'],
  ['Parent or college-admin assistance', 'A person steps in when no option fits.'],
];

export const IMPACT_ITEMS: [string, string][] = [
  ['Fewer students stranded', 'A missed bus leads to a clear, verified next step.'],
  ['Better college visibility', 'Requests, approvals, incidents and notifications in one place.'],
  ['Safer fallback decisions', 'Every fallback is verified and approved before anyone boards.'],
  ['Better use of available seats', 'Spare seats and partner transport meet real requests.'],
  ['Clear responsibility across roles', 'Each role has a defined job and controlled access.'],
  ['Better partner-college coordination', 'Partner colleges join the same approval process.'],
];

export const TRUST_ITEMS: string[] = [
  'Verified student access',
  'College verification',
  'Approval-based booking',
  'Seat availability checks',
  'Driver manifest',
  'Boarding and no-show updates',
  'Incident reporting',
  'Parent visibility',
  'Role-based access',
  'Public transport boundaries: information only',
];

export const BOUNDARY_ITEMS: string[] = [
  'Payments',
  'Ticket checkout',
  'Ride-hailing',
  'Live GPS tracking (checkpoint updates only)',
  'Real-time traffic data',
  'Public transport ticket purchasing',
  'Booking confirmation without approval',
  'AI chatbot or voice AI',
];

export const ROUTES_DEMO: [string, string, number, StatusKind, string][] = [
  ['R-01', 'Main gate → Campus · 07:30', 12, 'success', 'Seats available'],
  ['R-02', 'City centre → Campus · 08:10', 8, 'success', 'Seats available'],
  ['R-03', 'Station → Campus · 08:40', 3, 'warning', 'Few seats left'],
];

export const SCREENS: Record<string, ScreenSpec> = {
  studentDash: {
    roleLabel: 'Student view',
    title: 'Student dashboard',
    rows: [
      ['Account', 'College verified', 'success', 'Verified'],
      ['Active request', 'None submitted', 'pending', 'No request yet'],
      ['Routes', 'Approved for your college', 'info', '3 routes'],
    ],
  },
  routeDetail: {
    roleLabel: 'Student view',
    title: 'Route details · R-01',
    hasMap: true,
    rows: [
      ['Stop 1', '07:30', 'success', 'Departed'],
      ['Stop 2', '07:42', 'pending', 'Next stop'],
      ['Stop 3', '07:55', 'pending', 'Upcoming'],
    ],
  },
  manifest: {
    roleLabel: 'Driver view',
    title: 'Passenger manifest',
    rows: [
      ['Student B', 'Approved', 'success', 'Boarded'],
      ['Student C', 'Approved', 'pending', 'Not yet boarded'],
      ['Student D', 'Approved', 'warning', 'No-show'],
    ],
  },
  operator: {
    roleLabel: 'Operator view',
    title: 'Operator dashboard',
    rows: [
      ['Request 1', 'Verified student · R-01', 'pending', 'Awaiting review'],
      ['Request 2', 'Verified student · R-02', 'success', 'Approved'],
      ['Request 3', 'Verified student · R-03', 'rejected', 'Rejected'],
    ],
  },
  verify: {
    roleLabel: 'College admin view',
    title: 'Student verification',
    rows: [
      ['Student account', 'Linked to college', 'success', 'Verified'],
      ['Student account', 'Awaiting check', 'pending', 'Pending verification'],
    ],
  },
  parent: {
    roleLabel: 'Parent view',
    title: 'Parent dashboard',
    rows: [
      ['Linked student', 'Student A', 'success', 'Linked'],
      ['Trip', 'Checkpoint status', 'pending', 'In progress'],
    ],
  },
  notifs: {
    roleLabel: 'College admin view',
    title: 'Notifications and incidents',
    rows: [
      ['Incident report', 'From a driver', 'error', 'Needs attention'],
      ['Delay notice', 'From a driver', 'warning', 'Delay reported'],
      ['Audit', 'Request approved', 'info', 'Logged'],
    ],
  },
};

export const ROLES_LIST: [string, keyof typeof SCREENS][] = [
  ['Student', 'studentDash'],
  ['Operator', 'operator'],
  ['Driver', 'manifest'],
  ['College admin', 'verify'],
  ['Parent', 'parent'],
  ['Incidents', 'notifs'],
];

export const PICKUP_STOPS: Record<string, string> = {
  'Stop 1': '07:30',
  'Stop 2': '07:42',
  'Stop 3': '07:55',
};

export const REQUEST_REASONS: [string, StatusKind][] = [
  ['Delay on route', 'pending'],
  ['Route change', 'info'],
  ['Confusion', 'warning'],
  ['Incident', 'error'],
];

export interface StoryStopConfig {
  id?: string;
  name: string;
  sec: number;
  icon: StatusKind;
}

export const STOP_ORDER: StoryStopConfig[] = [
  { id: 'hero', name: 'Start', sec: 0, icon: 'info' },
  { id: 'c-problem', name: 'Problem', sec: 1, icon: 'error' },
  { name: 'Before / after', sec: 1, icon: 'info' },
  { name: 'Verify', sec: 2, icon: 'check' as unknown as StatusKind },
  { name: 'Routes', sec: 3, icon: 'info' },
  { name: 'Route map', sec: 3, icon: 'info' },
  { id: 'c-request', name: 'Request', sec: 4, icon: 'pending' },
  { name: 'Ranking', sec: 4, icon: 'info' },
  { id: 'c-approve', name: 'Approve', sec: 5, icon: 'pending' },
  { name: 'Board', sec: 6, icon: 'info' },
  { name: 'Parent', sec: 7, icon: 'info' },
  { name: 'Updates', sec: 7, icon: 'info' },
  { name: 'Impact', sec: 8, icon: 'info' },
  { id: 'c-roles', name: 'Roles', sec: 8, icon: 'info' },
  { name: 'Trust', sec: 8, icon: 'info' },
  { name: 'Boundaries', sec: 8, icon: 'rejected' },
  { id: 'c-cta', name: 'College', sec: 9, icon: 'info' },
];



