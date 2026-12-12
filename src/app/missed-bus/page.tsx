import Link from 'next/link'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { CancelBookingForm } from '@/components/bookings/cancel-booking-form'
import { MissedBusForm } from '@/components/missed-bus/missed-bus-form'
import { RecommendationBookingForm } from '@/components/missed-bus/recommendation-booking-form'
import { getMissedBusOptions } from '@/lib/supabase/missedBus'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

function formatRecommendationType(type: string) {
  return type.replaceAll('_', ' ')
}

function formatTime(time: string) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${time}`))
}

export default async function MissedBusPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const { trips, request, recommendations, error } = await getMissedBusOptions()

  return (
    <AppShell profile={profile} activePath="/missed-bus" title="Missed my bus" description="Tell us about the trip you missed so approved alternatives can be checked.">
        {error ? (
          <p className="mt-8 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error}</p>
        ) : request ? (
          <section className="mt-8 border border-amber-200 bg-amber-50 p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-amber-800">Active request</p>
            <h2 className="mt-2 text-xl font-semibold capitalize text-amber-950">{formatStatus(request.status)}</h2>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              Your request is saved and the available fallback options have been ranked for review.
            </p>
            {request.reason ? <p className="mt-3 text-sm text-amber-900">Reason: {request.reason}</p> : null}

            <div className="mt-6 border-t border-amber-200 pt-6">
              <p className="text-xs font-medium uppercase tracking-wide text-amber-800">Recommended alternatives</p>
              <div className="mt-4 space-y-3">
                {recommendations.length ? (
                  recommendations.map((recommendation) => (
                    <article className="border border-slate-200 bg-white p-4" key={recommendation.id}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                            Option {recommendation.rank} · {formatRecommendationType(recommendation.type)}
                          </p>
                          <h3 className="mt-2 font-medium capitalize text-slate-900">
                            {recommendation.trip?.routeName ?? recommendation.publicTransport?.name ?? (recommendation.type === 'emergency_transport' ? 'College emergency transport' : 'College admin help')}
                          </h3>
                        </div>
                        <span className="border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium capitalize text-emerald-800">
                          {formatStatus(recommendation.status)}
                        </span>
                      </div>

                      {recommendation.trip ? (
                        <p className="mt-3 text-sm text-slate-600">
                          {recommendation.trip.originName} to {recommendation.trip.destinationName} · Departure {formatTime(recommendation.trip.departureTime)} · {recommendation.trip.availableSeats ?? 'Unknown'} of {recommendation.trip.totalSeats ?? 'Unknown'} seats available
                        </p>
                      ) : recommendation.publicTransport ? (
                        <div className="mt-3 text-sm text-slate-600">
                          {recommendation.publicTransport.providerName} · {recommendation.publicTransport.mode}
                          {recommendation.publicTransport.fareMin !== null ? ` · Fare ${recommendation.publicTransport.fareMin}${recommendation.publicTransport.fareMax !== null ? `-${recommendation.publicTransport.fareMax}` : ''}` : ''}
                          <span className="mt-1 block">Crowd: {recommendation.publicTransport.crowdLevel ?? 'unknown'} · Transfers: {recommendation.publicTransport.transferCount ?? 0} · Average wait: {recommendation.publicTransport.averageWaitMinutes ?? 0} min</span>
                          {recommendation.publicTransport.serviceNotes ? <span className="mt-1 block">{recommendation.publicTransport.serviceNotes}</span> : null}
                          {recommendation.publicTransport.safetyNotes ? <span className="mt-1 block">Safety: {recommendation.publicTransport.safetyNotes}</span> : null}
                        </div>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-slate-600">{recommendation.reason}</p>
                        <p className="text-sm font-medium text-slate-900">
                          Match {recommendation.score === null ? 'N/A' : `${Math.round(recommendation.score * 100)}%`}
                        </p>
                      </div>

                      {recommendation.booking ? (
                        <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                          Booking {recommendation.booking.bookingCode}: {formatStatus(recommendation.booking.status)}
                          {recommendation.booking.rejectionReason ? <span className="mt-1 block">Reason: {recommendation.booking.rejectionReason}</span> : null}
                          {['requested', 'approved', 'waitlisted'].includes(recommendation.booking.status) ? (
                            <CancelBookingForm bookingId={recommendation.booking.id} />
                          ) : null}
                        </div>
                      ) : recommendation.type === 'public_transport' ? (
                        <p className="mt-4 border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                          Information only. RouteBridge does not book public transport.
                        </p>
                      ) : recommendation.type === 'emergency_transport' && recommendation.status === 'approved' ? (
                        <p className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Emergency transport request approved by the college admin. Follow the admin&apos;s transport instructions.</p>
                      ) : recommendation.type === 'emergency_transport' && recommendation.status === 'rejected' ? (
                        <p className="mt-4 border border-red-200 bg-red-50 p-3 text-sm text-red-800">Emergency transport request was rejected. Contact your college admin for further help.</p>
                      ) : recommendation.type === 'admin_help' ? null : recommendation.trip || recommendation.type === 'emergency_transport' ? (
                        <RecommendationBookingForm recommendation={recommendation} />
                      ) : null}
                    </article>
                  ))
                ) : (
                  <p className="border border-slate-200 bg-white p-4 text-sm text-slate-600">
                    No alternative transport options are available yet.
                  </p>
                )}
              </div>
              <p className="mt-4 text-xs text-amber-900">Booking requests are reviewed by an approved college admin or operator. Final boarding status is updated by the assigned driver.</p>
            </div>
          </section>
        ) : (
          <section className="mt-8 border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Request transport help</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900">Submit a missed-bus request</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Select today&apos;s trip and your pickup stop. You can have one active request at a time.
            </p>
            <div className="mt-6">
              <MissedBusForm trips={trips} />
            </div>
          </section>
        )}

        <Link className="mt-6 inline-block text-sm font-medium text-slate-900 underline" href="/dashboard">
          Back to dashboard
        </Link>
    </AppShell>
  )
}
