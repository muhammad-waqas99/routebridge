import { SignupForm } from '@/components/auth/signup-form'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function SignupPage() {
  const supabase = await createClient()
  const { data: colleges } = await supabase
    .from('colleges')
    .select('id, name, code')
    .eq('verification_status', 'verified')
    .order('name')

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-md border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">Create a student account</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Your college will verify your student information before transport access is enabled.
        </p>
        <div className="mt-8">
          {colleges?.length ? (
            <SignupForm colleges={colleges} />
          ) : (
            <p className="border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No verified colleges are available for signup yet.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
