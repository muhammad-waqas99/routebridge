import React from 'react';
import { PICKUP_STOPS, REQUEST_REASONS, type StatusKind } from '../data/storyData';
import { StatusBadge, StatusIcon } from './Icons';

export interface DemoRequestState {
  pick: string;
  why: string;
  sent: boolean;
  dec: 'pending' | 'approved' | 'rejected';
}

export const RequestPanel: React.FC<{
  state: DemoRequestState;
  onChange: (updater: (prev: DemoRequestState) => DemoRequestState) => void;
}> = ({ state, onChange }) => (
  <>
    <ol className="stp" aria-label="Request steps">
      <li className="on">
        <i>1</i>Pickup
      </li>
      <li className="on">
        <i>2</i>Reason
      </li>
      <li className={state.sent ? 'on' : ''}>
        <i>3</i>Submit
      </li>
    </ol>
    <div className="fld2">
      <b>Pickup stop</b>
      <div className="tiles">
        {Object.entries(PICKUP_STOPS).map(([stopName, time]) => (
          <button
            key={stopName}
            type="button"
            className="tile"
            aria-pressed={state.pick === stopName}
            onClick={() => onChange((prev) => ({ ...prev, pick: stopName }))}
          >
            <span>
              <StatusIcon kind="info" />
              {stopName}
            </span>
            <small>{time}</small>
          </button>
        ))}
      </div>
    </div>
    <div className="fld2">
      <b>Reason</b>
      <div className="tiles">
        {REQUEST_REASONS.map(([reason, icon]) => (
          <button
            key={reason}
            type="button"
            className="tile"
            aria-pressed={state.why === reason}
            onClick={() => onChange((prev) => ({ ...prev, why: reason }))}
          >
            <span>
              <StatusIcon kind={icon} />
              {reason}
            </span>
          </button>
        ))}
      </div>
    </div>
    <div className="sum ticket-stub">
      <span className="meta">BOARDING PASS SLIP // PENDING APPROVAL</span>
      <div>
        Fallback from <b>{state.pick}</b> ({PICKUP_STOPS[state.pick]}) · reason: <b>{state.why}</b>
      </div>
    </div>
    {state.sent ? (
      <div className="actions">
        <StatusBadge kind="pending" label="Submitted · awaiting approval" />
        <button
          className="btn"
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, sent: false, dec: 'pending' }))}
        >
          Edit request
        </button>
      </div>
    ) : (
      <button
        className="btn p wide"
        type="button"
        onClick={() => onChange((prev) => ({ ...prev, sent: true, dec: 'pending' }))}
      >
        Submit request
      </button>
    )}
  </>
);

export const ApprovalPanel: React.FC<{
  state: DemoRequestState;
  onChange: (updater: (prev: DemoRequestState) => DemoRequestState) => void;
}> = ({ state, onChange }) => {
  const d = state.dec;
  const dk: StatusKind = d === 'approved' ? 'success' : d === 'rejected' ? 'rejected' : 'pending';
  const dt = d === 'approved' ? 'Approved' : d === 'rejected' ? 'Rejected' : 'Awaiting review';

  return (
    <>
      <h4>Booking approval · college admin view</h4>
      {state.sent ? (
        <>
          <div className="rt ctrl-queue-card">
            <div className="row2">
              <b>Verified student · {state.pick}</b>
              <StatusBadge kind={dk} label={dt} />
            </div>
            <span className="muted">Reason: {state.why}</span>
          </div>
          <div className="row2 ctrl-seat-row">
            <span>Shuttle 2 · seat availability</span>
            <StatusBadge
              kind={d === 'approved' ? 'success' : 'info'}
              label={`${d === 'approved' ? 2 : 3} seats left`}
            />
          </div>
          <div className="actions">
            <button
              className="btn p"
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, dec: 'approved' }))}
            >
              Approve
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, dec: 'rejected' }))}
            >
              Reject
            </button>
          </div>
          <p>
            Route status:{' '}
            {d === 'approved'
              ? 'approved fallback route'
              : d === 'rejected'
              ? 'request rejected'
              : 'pending approval'}
            .
          </p>
        </>
      ) : (
        <>
          <p>No request yet. Submit one in the Request step and it appears here for review.</p>
          <StatusBadge kind="pending" label="Nothing to review" />
        </>
      )}
    </>
  );
};

export const ManifestPanel: React.FC<{ state: DemoRequestState }> = ({ state }) => {
  const d = state.dec;
  return (
    <>
      <h4>Passenger manifest · driver view</h4>
      <ul className="pn">
        <li>
          <span>
            Student B<small className="meta"> · approved</small>
          </span>
          <StatusBadge kind="success" label="Boarded" />
        </li>
        <li>
          <span>
            Student C<small className="meta"> · approved</small>
          </span>
          <StatusBadge kind="pending" label="Not yet boarded" />
        </li>
        <li>
          <span>
            Requesting student<small className="meta"> · {state.pick}</small>
          </span>
          {d === 'approved' ? (
            <StatusBadge kind="success" label="Approved · ready to board" />
          ) : d === 'rejected' ? (
            <StatusBadge kind="rejected" label="Rejected · not on manifest" />
          ) : (
            <StatusBadge kind="pending" label="Not approved yet" />
          )}
        </li>
      </ul>
      <div className="actions">
        <StatusBadge
          kind={d === 'approved' ? 'success' : 'pending'}
          label={`Sliding door: ${d === 'approved' ? 'boarding' : 'closed'}`}
        />
        <StatusBadge kind="info" label="Boarding · no-show · drop-off" />
      </div>
    </>
  );
};

export const ParentPanel: React.FC<{ state: DemoRequestState }> = ({ state }) => {
  const approved = state.dec === 'approved';
  return (
    <>
      <div className="prof">
        <div className="av" aria-hidden="true">
          A
        </div>
        <div>
          <h3>Student A</h3>
          <p>Linked student</p>
        </div>
      </div>
      <div className="parent-link-strip">
        <StatusBadge
          kind={approved ? 'success' : 'pending'}
          label={approved ? 'Trip approved' : 'No active trip'}
        />
        <span className="meta">{approved ? `Stop: ${state.pick}` : 'Checkpoint idle'}</span>
      </div>
      <p>Updates advance at each verified route checkpoint.</p>
    </>
  );
};

export const TimelinePanel: React.FC<{ state: DemoRequestState }> = ({ state }) => {
  const d = state.dec;
  const items: [string, StatusKind][] = [
    ['Request submitted', state.sent ? 'success' : 'pending'],
    ['Approved by college', d === 'approved' ? 'success' : d === 'rejected' ? 'rejected' : 'pending'],
    ['Boarded the shuttle', d === 'approved' ? 'success' : 'pending'],
    ['Arrived at the college', 'pending'],
  ];

  return (
    <ol className="tl">
      {items.map(([label, status]) => (
        <li key={label} className={`tl-node tl-${status}`}>
          <span className="tl-dot" aria-hidden="true" />
          <div className="tl-body">
            <b>{label}</b>
            <StatusBadge
              kind={status}
              label={status === 'success' ? 'Done' : status === 'rejected' ? 'Rejected' : 'Waiting'}
            />
          </div>
        </li>
      ))}
    </ol>
  );
};



