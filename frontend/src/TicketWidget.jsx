// Dummy assignee — not wired to a real support roster, just a representative placeholder.
const DUMMY_ASSIGNEE = {
  name: 'Priya Sharma',
  role: 'Support Specialist',
  initials: 'PS',
  phone: '+91 98765 43210',
  email: 'priya.sharma@justswish.in',
}

function TicketIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    </svg>
  )
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  )
}

export default function TicketWidget({ ticketId }) {
  return (
    <div className="mt-1 w-full max-w-sm overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-md">
      <div className="flex items-center justify-between border-b border-gray-100 bg-swish-cream px-4 py-2.5">
        <div className="flex items-center gap-1.5 text-swish-ink">
          <TicketIcon />
          <span className="text-xs font-semibold">Support Ticket</span>
        </div>
        <span className="rounded-full bg-swish-yellow px-2 py-0.5 text-[10px] font-bold text-swish-ink">
          Open
        </span>
      </div>

      <div className="px-4 py-3">
        <a
          href={`#ticket-${ticketId}`}
          className="text-sm font-bold text-swish-green underline decoration-swish-green/40 underline-offset-2 hover:text-swish-green-dark"
        >
          {ticketId}
        </a>
      </div>

      <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-swish-green/15 text-xs font-bold text-swish-green">
            {DUMMY_ASSIGNEE.initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-swish-ink">{DUMMY_ASSIGNEE.name}</p>
            <p className="truncate text-[11px] text-swish-gray">{DUMMY_ASSIGNEE.role}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={`tel:${DUMMY_ASSIGNEE.phone}`}
            aria-label={`Call ${DUMMY_ASSIGNEE.name}`}
            className="flex h-8 w-8 items-center justify-center rounded-full text-swish-gray transition-colors hover:bg-swish-green/10 hover:text-swish-green"
          >
            <PhoneIcon />
          </a>
          <a
            href={`mailto:${DUMMY_ASSIGNEE.email}`}
            aria-label={`Email ${DUMMY_ASSIGNEE.name}`}
            className="flex h-8 w-8 items-center justify-center rounded-full text-swish-gray transition-colors hover:bg-swish-green/10 hover:text-swish-green"
          >
            <MailIcon />
          </a>
        </div>
      </div>
    </div>
  )
}
