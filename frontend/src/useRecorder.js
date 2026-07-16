import { useCallback, useRef, useState } from 'react'

// Records microphone audio via MediaRecorder. start() asks for mic permission and
// begins recording, stop() resolves with the recorded Blob (or null if nothing was
// captured), cancel() discards the recording. The mic stream is released as soon as
// recording ends, so the browser's recording indicator never lingers.
export default function useRecorder() {
  const [recording, setRecording] = useState(false)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])

  const cleanup = useCallback(() => {
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop())
    recorderRef.current = null
    chunksRef.current = []
    setRecording(false)
  }, [])

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const recorder = new MediaRecorder(stream)
    recorderRef.current = recorder
    chunksRef.current = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    recorder.start()
    setRecording(true)
  }, [])

  const stop = useCallback(
    () =>
      new Promise((resolve) => {
        const recorder = recorderRef.current
        if (!recorder || recorder.state === 'inactive') {
          cleanup()
          resolve(null)
          return
        }
        recorder.onstop = () => {
          // Chrome/Firefox record audio/webm, Safari audio/mp4 — keep whichever it was.
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          })
          cleanup()
          resolve(blob.size > 0 ? blob : null)
        }
        recorder.stop()
      }),
    [cleanup]
  )

  const cancel = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    cleanup()
  }, [cleanup])

  return { recording, start, stop, cancel }
}
