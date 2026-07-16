import { useEffect, useRef, useState } from 'react'
import ChatMessage from './ChatMessage'
import LandingScreen from './LandingScreen'
import TransitionOverlay from './TransitionOverlay'
import { sendMessage, transcribeAudio } from './api'
import useLiveTranscript from './useLiveTranscript'
import useRecorder from './useRecorder'
import useSpeechPlayer from './useSpeechPlayer'
import chatBackground from './assets/chat-background.png'
import swishLogoCompact from './assets/swish-logo-compact.png'
import swityAvatar from './assets/swity-avatar.png'

const WELCOME_MESSAGE = {
  role: 'assistant',
  content:
    "Hey, I'm Swity! I'm here to help with anything Swish support-related. What can I help you with today?",
  showFeedback: false,
}

const LOADING_PHRASES = [
  "Swity's checking the kitchen...",
  'Plating your answer...',
  'One sec, almost there...',
  'Whisking up a response...',
  'Double-checking with the team...',
  'Simmering on it...',
  'Almost ready to serve...',
  'Just a moment...',
]

const QUICK_TOPICS = [
  { label: 'Ordering & Delivery', prompt: 'I have a question about ordering and delivery.' },
  { label: 'Payments', prompt: 'I have a question about payments.' },
  { label: 'Refunds', prompt: 'I have a question about refunds.' },
  { label: 'Account & Profile', prompt: 'I have a question about my account and profile.' },
  { label: 'Support & Safety', prompt: 'I have a question about support and safety.' },
]

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z" />
      <path d="M19 11a7 7 0 0 1-14 0" />
      <path d="M12 18v3" />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </svg>
  )
}

export default function App() {
  const [chatStarted, setChatStarted] = useState(false)
  const [transitioning, setTransitioning] = useState(false)
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [loadingPhraseIndex, setLoadingPhraseIndex] = useState(0)
  const [transcribing, setTranscribing] = useState(false)
  const bottomRef = useRef(null)
  const { recording, start: startRecording, stop: stopRecording } = useRecorder()
  const { speak: speakText, stop: stopSpeaking } = useSpeechPlayer()
  const {
    transcript: liveTranscript,
    start: startLivePreview,
    stop: stopLivePreview,
    reset: resetLivePreview,
  } = useLiveTranscript()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading, recording, transcribing, liveTranscript])

  useEffect(() => {
    if (!loading) return
    setLoadingPhraseIndex(0)
    const interval = setInterval(() => {
      setLoadingPhraseIndex((i) => (i + 1) % LOADING_PHRASES.length)
    }, 1400)
    return () => clearInterval(interval)
  }, [loading])

  async function sendUserMessage(text, { spoken = false } = {}) {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    stopSpeaking()
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setLoading(true)
    setError(null)

    try {
      const data = await sendMessage(conversationId, trimmed)
      setConversationId(data.conversation_id)
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.response,
          escalated: data.escalated,
          ticketId: data.ticket_id,
        },
      ])
      // Voice-initiated turns get a spoken reply; typed turns stay silent.
      if (spoken) speakText(data.response)
    } catch (err) {
      setError(err.message || 'Something went wrong reaching Swity. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleMicClick() {
    if (loading || transcribing) return

    if (recording) {
      setTranscribing(true)
      stopLivePreview()
      let text = null
      try {
        const blob = await stopRecording()
        if (blob) text = await transcribeAudio(blob)
      } catch (err) {
        setError(err.message || 'Something went wrong reaching Swity. Please try again.')
      } finally {
        // Clear the live preview bubble in the same pass that (potentially)
        // appends the real user message below, so the text never doubles up.
        resetLivePreview()
        setTranscribing(false)
      }
      if (text) await sendUserMessage(text, { spoken: true })
      return
    }

    stopSpeaking()
    setError(null)
    try {
      await startRecording()
      startLivePreview()
    } catch {
      setError('Swity needs microphone access for voice mode — please allow it and try again.')
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    const text = input
    setInput('')
    sendUserMessage(text)
  }

  if (!chatStarted) {
    return (
      <LandingScreen
        onStart={() => {
          setChatStarted(true)
          setTransitioning(true)
        }}
      />
    )
  }

  return (
    <div className="flex h-screen animate-chat-in flex-col bg-white font-sans">
      {transitioning && <TransitionOverlay onDone={() => setTransitioning(false)} />}
      <header className="relative z-10 border-b border-black/[0.06] bg-[#eef9f1] px-5 py-3 shadow-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={swityAvatar}
              alt="Swity"
              className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-sm"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-heading text-[15px] font-bold text-swish-ink">Swity</span>
                <img src={swishLogoCompact} alt="Swish" className="h-3 w-auto opacity-60" />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-swish-gray">
                <span className="h-1.5 w-1.5 rounded-full bg-swish-green" />
                Online
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Menu"
              className="flex h-8 w-8 items-center justify-center rounded-full text-swish-gray transition-colors hover:bg-black/5 hover:text-swish-ink"
            >
              <MenuIcon />
            </button>
            <button
              type="button"
              aria-label="Profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-swish-green text-[11px] font-bold text-white"
            >
              CM
            </button>
          </div>
        </div>
      </header>

      {/* This wrapper never scrolls — it just clips — so the background image inside
          it stays put while <main> scrolls its own content on top of it. */}
      <div className="relative flex-1 overflow-hidden">
        <img
          src={chatBackground}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-white/78" />

        <main className="relative h-full overflow-y-auto px-6 pb-28 pt-4">
          <div className="relative mx-auto flex max-w-2xl flex-col gap-3">
            {messages.map((m, i) => (
              <ChatMessage
                key={i}
                role={m.role}
                content={m.content}
                escalated={m.escalated}
                ticketId={m.ticketId}
                showFeedback={m.showFeedback ?? true}
                onSpeak={m.role === 'assistant' ? () => speakText(m.content) : undefined}
              />
            ))}

            {/* Live voice preview — what the browser hears while recording, replaced
                by the backend's authoritative transcript once it comes back. */}
            {(recording || transcribing) && (
              <div className="flex justify-end">
                <div className="max-w-[75%] rounded-2xl rounded-br-sm bg-swish-green/60 px-4 py-2.5 text-sm italic leading-relaxed whitespace-pre-wrap text-white shadow-sm">
                  {liveTranscript || (recording ? 'Listening…' : 'Transcribing…')}
                </div>
              </div>
            )}

            {messages.length <= 1 && (
              <div className="flex flex-wrap justify-center gap-2 px-2 py-1">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    onClick={() => sendUserMessage(topic.prompt)}
                    disabled={loading}
                    className="rounded-full border border-swish-green/30 bg-white px-3.5 py-2 text-xs font-semibold text-swish-green shadow-sm transition-colors hover:bg-swish-green hover:text-white disabled:opacity-40"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-gray-100 bg-swish-cream px-4 py-3 shadow-sm">
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-swish-green [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-swish-green [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-swish-green" />
                  </span>
                  <span className="text-sm font-medium text-swish-gray">
                    {LOADING_PHRASES[loadingPhraseIndex]}
                  </span>
                </div>
              </div>
            )}

            {error && <p className="text-center text-sm text-red-500">{error}</p>}
            <div ref={bottomRef} />
          </div>
        </main>

        {/* Floating input widget — hovers above the chat instead of a full-width footer bar. */}
        <form
          onSubmit={handleSubmit}
          className="absolute inset-x-0 bottom-4 z-10 mx-auto flex w-[calc(100%-2rem)] max-w-2xl items-center gap-1.5 rounded-3xl border border-gray-100 bg-white px-3 py-3 shadow-[0_10px_35px_rgba(0,0,0,0.18)]"
        >
          <button
            type="button"
            onClick={handleMicClick}
            disabled={loading || transcribing}
            aria-label={recording ? 'Stop recording and send' : 'Speak to Swity'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
              recording
                ? 'animate-pulse bg-red-500 text-white'
                : 'text-swish-gray hover:bg-swish-green/10 hover:text-swish-green'
            }`}
          >
            {transcribing ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-swish-green border-t-transparent"
              />
            ) : recording ? (
              <StopIcon />
            ) : (
              <MicIcon />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Swity something..."
            className="flex-1 border-none bg-transparent text-sm text-swish-ink outline-none placeholder:text-swish-gray"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-swish-green text-white shadow-sm transition-transform active:scale-95 disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </form>
      </div>
    </div>
  )
}
