import { ArrowUpRight, Bell, CalendarDays, ChevronDown, GraduationCap, Landmark, MapPin, Route, Ticket, University } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { CopyValue } from './copy-value'
import { PersonalDetails } from './personal-details'
import { StudentPass } from './student-pass'
import '../student-shell.css'
import '../routes/finder.css'
import './profile.css'

export const instant = false

const shortcuts = [
  { href: '/routes', label: 'Find routes', icon: Route },
  { href: '/bookings', label: 'My bookings', icon: Ticket },
  { href: '/notifications', label: 'Notifications', icon: Bell },
]

export default async function ProfilePage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const { data: student, error } = await supabase
    .from('students')
    .select('student_number, verification_status, colleges(name, code, city), users(phone)')
    .eq('user_id', profile.id)
    .single()
  const college = Array.isArray(student?.colleges) ? student.colleges[0] : student?.colleges
  const contact = Array.isArray(student?.users) ? student.users[0] : student?.users
  const verified = student?.verification_status === 'verified'
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/profile" title="Profile" routeFinder>
      <div className="route-finder profile-workspace">
        <header className="finder-heading">
          <div>
            <h1>Profile</h1>
            <p><GraduationCap size={19} /> Your student pass and account details</p>
          </div>
          <span>
            <CalendarDays size={17} />
            {formatDate(clock.date)}
            <i />
            {clock.simulated && 'Demo · '}{clock.time} PKT
          </span>
        </header>
        {error || !student || !contact ? (
          <p className="notice warning" role="alert">
            Could not load your profile. <a href="/profile">Try again</a>
          </p>
        ) : (
          <div className="profile-layout">
            <StudentPass
              fullName={profile.full_name}
              college={college?.name ?? 'College not linked'}
              number={student.student_number}
              verified={verified}
            />
            <PersonalDetails fullName={profile.full_name} email={profile.email} phone={contact.phone ?? ''} />
            <section className="profile-panel enrollment-details">
              <div className="profile-heading">
                <h2>College enrollment</h2>
                <GraduationCap size={24} />
              </div>
              <div className="profile-field">
                <University size={19} />
                <div><span>College</span>{college?.name ?? 'Not linked'}</div>
                {college?.city && <span className="profile-city"><MapPin size={15} />{college.city}</span>}
              </div>
              <div className="profile-field">
                <Landmark size={19} />
                <div><span>College code</span>{college?.code ?? 'Not available'}</div>
                {college?.code && <CopyValue label="college code" value={college.code} />}
              </div>
              <details>
                <summary>What does my enrollment allow? <ChevronDown size={18} /></summary>
                <p>{verified
                  ? 'You can view college routes, report a missed bus and request a seat. Each seat request needs approval.'
                  : 'Your college needs to confirm your student details before you can use transport.'}</p>
                <p>Contact your college to correct your enrollment details.</p>
              </details>
            </section>
            <nav className="profile-panel profile-shortcuts" aria-label="Transport shortcuts">
              <h2>Quick links</h2>
              {shortcuts.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href}>
                  <span><Icon size={20} /></span>{label}<ArrowUpRight size={19} />
                </Link>
              ))}
            </nav>
          </div>
        )}
      </div>
    </AppShell>
  )
}
