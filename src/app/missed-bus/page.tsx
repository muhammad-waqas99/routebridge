import Link from 'next/link'
import { connection } from 'next/server'

import { closeMissedBusRequest } from '@/app/actions/missedBus'
import { OperationForm } from '@/components/ui/operation-form'
import { AppShell } from '@/components/layout/app-shell'
import { CancelBookingForm } from '@/components/bookings/cancel-booking-form'
import { MissedBusForm } from '@/components/missed-bus/missed-bus-form'
import { RecommendationBookingForm } from '@/components/missed-bus/recommendation-booking-form'
import { formatTime } from '@/lib/formatters'
import { getMissedBusOptions } from '@/lib/supabase/missedBus'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

function formatRecommendationType(type: string) {
  return type.replaceAll('_', ' ')
}

export default async function MissedBusPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const { trips, request, recommendations, error } = await getMissedBusOptions()

  return (
    <AppShell profile={profile} activePath="/missed-bus" title="Missed my bus" description="Tell us about the trip you missed so approved alternatives can be checked.">
        {error ? (
          <p className="panel panel-pad notice warning">{error}</p>
        ) : request ? (
          <section className="panel panel-pad">
            <p className="eyebrow">Active request</p>
            <h2 className="panel-title capitalize">{formatStatus(request.status)}</h2>
            <p className="panel-sub">
              Your request is saved and the available fallback options have been ranked for review.
            </p>
            {request.reason ? <p className="timeline-desc">Reason: {request.reason}</p> : null}

            {!recommendations.some((option) => option.booking || option.status === 'pending') && (
              <OperationForm action={closeMissedBusRequest}>
                <input type="hidden" name="requestId" value={request.id} />
                <button type="submit" className="btn btn-secondary">Close request</button>
              </OperationForm>
            )}

            <div className="divider-form">
              <p className="eyebrow">Recommended alternatives</p>
              <div className="grid">
                {recommendations.length ? (
                  recommendations.map((recommendation) => (
                    <article className="panel route-card recommendation-card" key={recommendation.id}>
                      <div className="route-top">
                        <div>
                          <p className="eyebrow">
                            Option {recommendation.rank} · {formatRecommendationType(recommendation.type)}
                          </p>
                          <h3 className="route-title capitalize">
                            {recommendation.trip?.routeName ?? recommendation.publicTransport?.name ?? (recommendation.type === 'emergency_transport' ? 'College emergency transport' : 'College admin help')}
                          </h3>
                        </div>
                        <span className={`badge capitalize ${recommendation.status === 'available' ? 'success' : ''}`}>
                          {formatStatus(recommendation.status)}
                        </span>
                      </div>

                      {recommendation.trip ? (
                        <div className="recommendation-detail">
                          <span className="meta-pill">{recommendation.trip.originName} → {recommendation.trip.destinationName}</span>
                          <span className="meta-pill">Departure {formatTime(recommendation.trip.departureTime)}</span>
                          <span className="meta-pill">{recommendation.trip.availableSeats ?? 'Seat data unavailable'} of {recommendation.trip.totalSeats ?? 'capacity unavailable'} seats available</span>
                        </div>
                      ) : recommendation.publicTransport ? (
                        <div className="timeline-desc">
                          {recommendation.publicTransport.providerName} · {recommendation.publicTransport.mode}
                          {recommendation.publicTransport.fareMin !== null ? ` · Fare ${recommendation.publicTransport.fareMin}${recommendation.publicTransport.fareMax !== null ? `-${recommendation.publicTransport.fareMax}` : ''}` : ''}
                          <span className="block">Crowd: {recommendation.publicTransport.crowdLevel ?? 'unknown'} · Transfers: {recommendation.publicTransport.transferCount ?? 0} · Average wait: {recommendation.publicTransport.averageWaitMinutes ?? 0} min</span>
                          {recommendation.publicTransport.serviceNotes ? <span className="block">{recommendation.publicTransport.serviceNotes}</span> : null}
                          {recommendation.publicTransport.safetyNotes ? <span className="block">Safety: {recommendation.publicTransport.safetyNotes}</span> : null}
                        </div>
                      ) : null}

                      <div className="route-footer recommendation-footer">
                        <p className="text-sm muted">{recommendation.reason}</p>
                      </div>

                      {recommendation.type === 'emergency_transport' && recommendation.booking ? (
                        <div className="notice success emergency-confirmation recommendation-booking-status">
                          <strong>Emergency transport approved · Seat confirmed</strong>
                          <span>Booking {recommendation.booking.bookingCode} · {formatStatus(recommendation.booking.status)}</span>
                          <span>Pickup: {recommendation.booking.pickupStopName}</span>
                          <span>Route: {recommendation.trip?.originName} → {recommendation.trip?.destinationName}</span>
                          <span>Departure: {recommendation.trip ? formatTime(recommendation.trip.departureTime) : 'Time unavailable'}</span>
                          <span>{recommendation.trip?.availableSeats ?? 0} seats remaining of {recommendation.trip?.totalSeats ?? 0}</span>
                        </div>
                      ) : recommendation.booking ? (
                        <div className="notice success recommendation-booking-status">
                          Booking {recommendation.booking.bookingCode}: {formatStatus(recommendation.booking.status)}
                          {recommendation.booking.rejectionReason ? <span className="mt-1 block">Reason: {recommendation.booking.rejectionReason}</span> : null}
                          {['requested', 'approved', 'waitlisted'].includes(recommendation.booking.status) ? (
                            <CancelBookingForm bookingId={recommendation.booking.id} />
                          ) : null}
                        </div>
                      ) : recommendation.type === 'public_transport' ? (
                        <p className="notice">
                          Information only. RouteBridge does not book public transport.
                        </p>
                      ) : recommendation.type === 'emergency_transport' && recommendation.status === 'approved' ? (
                        <p className="notice success">Emergency transport request approved by the college admin. Follow the admin&apos;s transport instructions.</p>
                      ) : recommendation.type === 'emergency_transport' && recommendation.status === 'rejected' ? (
                        <p className="notice warning">Emergency transport request was rejected. Contact your college admin for further help.</p>
                      ) : recommendation.status === 'pending' ? (
                        <p className="notice">Waiting for college approval.</p>
                      ) : recommendation.status === 'unavailable' ? (
                        <p className="notice warning">This departure is no longer available. Choose another option.</p>
                      ) : recommendation.trip && recommendation.status === 'available' ? (
                        <RecommendationBookingForm recommendation={recommendation} />
                      ) : null}
                    </article>
                  ))
                ) : (
                  <div className="empty">
                    No alternative transport options are available yet.
                  </div>
                )}
              </div>
              <p className="field-hint">Booking requests are reviewed by an approved college admin or operator. Final boarding status is updated by the assigned driver.</p>
            </div>
          </section>
        ) : (
          <section className="panel panel-pad">
            <p className="eyebrow">Request transport help</p>
            <h2 className="panel-title">Submit a missed-bus request</h2>
            <p className="panel-sub">
              Select today&apos;s trip and your pickup stop. You can have one active request at a time.
            </p>
            <div className="divider-form">
              <MissedBusForm trips={trips} />
            </div>
          </section>
        )}

        <Link className="btn btn-secondary page-back-action" href="/dashboard">
          Back to dashboard
        </Link>
    </AppShell>
  )
}
