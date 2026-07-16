import { useCallback, useRef } from 'react'
import { synthesizeSpeech } from './api'

// Must match the backend's /speak output: raw 24kHz 16-bit mono PCM.
const SAMPLE_RATE = 24000

// Streams spoken replies through the Web Audio API: each PCM chunk is scheduled
// on an AudioContext as soon as it downloads, so playback starts on the first
// chunk instead of after the whole file has been synthesized and fetched.
export default function useSpeechPlayer() {
  const sessionRef = useRef(null)

  const stop = useCallback(() => {
    const session = sessionRef.current
    if (!session) return
    sessionRef.current = null
    session.cancelled = true
    session.reader?.cancel().catch(() => {})
    session.ctx.close().catch(() => {})
  }, [])

  const speak = useCallback(
    async (text) => {
      stop()
      const session = {
        cancelled: false,
        ctx: new AudioContext({ sampleRate: SAMPLE_RATE }),
        reader: null,
      }
      sessionRef.current = session

      // Playback is best-effort — the reply is already on screen as text, so
      // synthesis/playback failures are silently ignored.
      try {
        await session.ctx.resume()
        const res = await synthesizeSpeech(text)
        if (session.cancelled) return

        const reader = res.body.getReader()
        session.reader = reader
        let nextStartTime = session.ctx.currentTime
        let carry = new Uint8Array(0)

        for (;;) {
          const { done, value } = await reader.read()
          if (done || session.cancelled) break

          // Stitch the previous chunk's carry byte back on, and hold back a
          // trailing byte if this chunk splits a 16-bit sample.
          const bytes = new Uint8Array(carry.length + value.length)
          bytes.set(carry)
          bytes.set(value, carry.length)
          const evenLength = bytes.length - (bytes.length % 2)
          carry = bytes.slice(evenLength)
          if (evenLength === 0) continue

          const pcm = new Int16Array(bytes.buffer, 0, evenLength / 2)
          const audioBuffer = session.ctx.createBuffer(1, pcm.length, SAMPLE_RATE)
          const channel = audioBuffer.getChannelData(0)
          for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768

          const source = session.ctx.createBufferSource()
          source.buffer = audioBuffer
          source.connect(session.ctx.destination)
          // Chunks are scheduled back-to-back on the context clock, so playback
          // is gapless even though they arrive at network pace.
          const startAt = Math.max(nextStartTime, session.ctx.currentTime)
          source.start(startAt)
          nextStartTime = startAt + audioBuffer.duration
        }

        // Release the AudioContext once the last scheduled chunk has played out.
        if (!session.cancelled) {
          const remainingMs = Math.max(0, (nextStartTime - session.ctx.currentTime) * 1000)
          setTimeout(() => {
            if (sessionRef.current === session) sessionRef.current = null
            session.ctx.close().catch(() => {})
          }, remainingMs + 250)
        }
      } catch {
        if (sessionRef.current === session) sessionRef.current = null
        session.ctx.close().catch(() => {})
      }
    },
    [stop]
  )

  return { speak, stop }
}
