import { connection } from 'next/server'

import { SignupForm } from '@/components/auth/signup-form'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function SignupPage() {
  await connection()
  const supabase = await createClient()
  const { data: colleges } = await supabase
    .from('colleges')
    .select('id, name, code')
    .eq('verification_status', 'verified')
    .order('name')

  return (
    <main className="auth-wrap">
      <section className="auth-aside"><Brand /><div><div className="eyebrow">STUDENT ACCESS</div><h1>Verify once. Travel with clarity.</h1><p>Create your student account and your college will review the enrollment details before transport access is enabled.</p></div><p className="text-sm">Your college controls verification and eligibility.</p></section>
      <section className="auth-content"><div className="auth-theme"><ThemeControl /></div><div className="auth-card"><h2>Create a student account</h2><p>Your college will verify your student information before transport access is enabled.</p><div>
          {colleges?.length ? (
            <SignupForm colleges={colleges} />
          ) : (
            <p className="notice warning">
              No verified colleges are available for signup yet.
            </p>
          )}
        </div></div></section>
    </main>
  )
}
