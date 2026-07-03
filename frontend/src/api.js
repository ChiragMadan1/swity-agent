const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

// Shown for any failure that isn't our backend's own graceful error response —
// never surface raw HTTP status codes or network errors to the user.
const FALLBACK_ERROR_MESSAGE =
  'Sorry, Swity is having trouble responding right now. Please try again in a moment.'

export async function sendMessage(conversationId, message) {
  let res

  try {
    res = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation_id: conversationId, message }),
    })
  } catch {
    throw new Error(FALLBACK_ERROR_MESSAGE)
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.detail || FALLBACK_ERROR_MESSAGE)
  }

  return res.json()
}
