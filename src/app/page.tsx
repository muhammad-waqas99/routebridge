import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <section className="w-full max-w-xl border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
          RouteBridge
        </p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-900">
          Verified transport fallback for students
        </h1>
        <p className="mt-4 text-base leading-7 text-slate-600">
          The project foundation is ready for the approval-based missed-bus
          rescue workflow.
        </p>
        <Link
          className="mt-6 inline-block rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white"
          href="/login"
        >
          Sign in
        </Link>
        <Link
          className="ml-3 mt-6 inline-block border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900"
          href="/signup"
        >
          Create account
        </Link>
      </section>
    </main>
  );
}
