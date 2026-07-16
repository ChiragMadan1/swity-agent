import { useEffect, useState } from 'react'
import swityAvatar from './assets/swity-avatar.png'
import TicketWidget from './TicketWidget'

const TYPEWRITER_MS_PER_CHAR = 12
const TICKET_ID_SPLIT_RE = /\b(SW-[0-9A-F]{6})\b/g
const TICKET_ID_MATCH_RE = /^SW-[0-9A-F]{6}$/

// Hyperlinks any ticket ID mentioned in message text (dummy link for now).
function linkifyTicketIds(text) {
  return text.split(TICKET_ID_SPLIT_RE).map((part, i) =>
    TICKET_ID_MATCH_RE.test(part) ? (
      <a
        key={i}
        href={`#ticket-${part}`}
        className="font-semibold text-swish-green underline decoration-swish-green/40 underline-offset-2 hover:text-swish-green-dark"
      >
        {part}
      </a>
    ) : (
      part
    )
  )
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  )
}

function ThumbsUpIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
    </svg>
  )
}

function ThumbsDownIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
      <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zM17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
    </svg>
  )
}

function useTypewriter(text, active) {
  const [display, setDisplay] = useState(active ? '' : text)

  useEffect(() => {
    if (!active) {
      setDisplay(text)
      return
    }

    setDisplay('')
    let i = 0
    const interval = setInterval(() => {
      i += 1
      setDisplay(text.slice(0, i))
      if (i >= text.length) clearInterval(interval)
    }, TYPEWRITER_MS_PER_CHAR)

    return () => clearInterval(interval)
  }, [text, active])

  return display
}

export default function ChatMessage({
  role,
  content,
  escalated,
  ticketId,
  showFeedback = true,
  onSpeak,
}) {
  const isUser = role === 'user'
  // Dummy feedback state — not wired to a backend yet, purely visual for now.
  const [feedback, setFeedback] = useState(null)
  const displayContent = useTypewriter(content, !isUser)
  const typingDone = displayContent === content

  return (
    <div
      className={`flex animate-message-in items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {!isUser && (
        <img
          src={swityAvatar}
          alt="Swity"
          className="h-8 w-8 shrink-0 rounded-full border border-swish-green/30 object-cover shadow-sm"
        />
      )}

      <div className="flex max-w-[75%] flex-col gap-1">
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isUser
              ? 'rounded-br-sm bg-swish-green text-white'
              : 'rounded-bl-sm border border-gray-100 bg-swish-cream text-swish-ink'
          }`}
        >
          {isUser ? content : linkifyTicketIds(displayContent)}
        </div>

        {!isUser && escalated && ticketId && typingDone && <TicketWidget ticketId={ticketId} />}

        {!isUser && (showFeedback || onSpeak) && (
          <div className="flex items-center gap-1 px-1">
            {onSpeak && (
              <button
                type="button"
                onClick={onSpeak}
                aria-label="Read aloud"
                className="flex h-6 w-6 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-swish-green/10 hover:text-swish-green"
              >
                <SpeakerIcon />
              </button>
            )}
            {showFeedback && (
              <>
                <button
                  type="button"
                  onClick={() => setFeedback((f) => (f === 'up' ? null : 'up'))}
                  aria-label="Helpful"
                  aria-pressed={feedback === 'up'}
                  className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                    feedback === 'up'
                      ? 'bg-swish-green/15 text-swish-green'
                      : 'text-gray-400 hover:bg-swish-green/10 hover:text-swish-green'
                  }`}
                >
                  <ThumbsUpIcon />
                </button>
                <button
                  type="button"
                  onClick={() => setFeedback((f) => (f === 'down' ? null : 'down'))}
                  aria-label="Not helpful"
                  aria-pressed={feedback === 'down'}
                  className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                    feedback === 'down'
                      ? 'bg-red-100 text-red-500'
                      : 'text-gray-400 hover:bg-red-50 hover:text-red-500'
                  }`}
                >
                  <ThumbsDownIcon />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
