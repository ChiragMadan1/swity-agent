import { useCallback, useRef, useState } from 'react'

const SpeechRecognitionImpl =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : undefined

// Live preview of what the user is saying while they record, via the browser's
// built-in Web Speech API (reliable in Chrome/Edge only). Preview-only: the
// authoritative transcript still comes from the backend's /transcribe once
// recording stops. On browsers without SpeechRecognition this is a silent no-op.
export default function useLiveTranscript() {
  const [transcript, setTranscript] = useState('')
  const recognitionRef = useRef(null)
  const finalizedRef = useRef('') // text banked from recognition sessions that already ended
  const sessionTextRef = useRef('') // text from the currently running recognition session

  const start = useCallback(() => {
    if (!SpeechRecognitionImpl) return
    finalizedRef.current = ''
    sessionTextRef.current = ''
    setTranscript('')

    const begin = () => {
      const recognition = new SpeechRecognitionImpl()
      recognitionRef.current = recognition
      recognition.continuous = true
      recognition.interimResults = true
      recognition.onresult = (event) => {
        let text = ''
        for (const result of event.results) text += result[0].transcript
        sessionTextRef.current = text
        setTranscript(`${finalizedRef.current} ${text}`.trim())
      }
      // Chrome ends recognition on pauses even with continuous=true — bank what
      // we have and restart, so the preview survives mid-sentence silences.
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return
        finalizedRef.current = `${finalizedRef.current} ${sessionTextRef.current}`.trim()
        sessionTextRef.current = ''
        begin()
      }
      recognition.onerror = () => {} // best-effort preview; errors just stop updates
      try {
        recognition.start()
      } catch {
        recognitionRef.current = null
      }
    }

    begin()
  }, [])

  // Stops listening but keeps the transcript on screen (shown while the
  // authoritative transcription is in flight); reset() clears it.
  const stop = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    recognition?.abort()
  }, [])

  const reset = useCallback(() => {
    stop()
    finalizedRef.current = ''
    sessionTextRef.current = ''
    setTranscript('')
  }, [stop])

  return { transcript, start, stop, reset }
}
