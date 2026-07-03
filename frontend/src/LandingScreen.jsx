import swityAvatar from './assets/swity-avatar.png'
import swishLogoFull from './assets/swish-logo-full.png'
import landingBackground from './assets/landing-background.png'

export default function LandingScreen({ onStart }) {
  return (
    <div className="relative flex h-screen flex-col items-center justify-center gap-6 overflow-hidden bg-swish-cream px-6 text-center font-sans">
      <img
        src={landingBackground}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover animate-[bg-drift_13s_ease-in-out_infinite]"
      />
      {/* Lightens the background pattern so it reads as a soft backdrop, not a dark scene. */}
      <div className="absolute inset-0 bg-white/15" aria-hidden="true" />

      <img
        src={swityAvatar}
        alt="Swity"
        className="relative h-28 w-28 rounded-full border-4 border-white object-cover shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
      />

      <img
        src={swishLogoFull}
        alt="Swish — 10-minute food delivery"
        className="relative h-10 w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
      />

      <p className="relative -mt-2 text-sm text-white [text-shadow:0_2px_6px_rgba(0,0,0,0.5)]">
        Chat with Swity, your support assistant.
      </p>

      <button
        type="button"
        onClick={onStart}
        className="relative rounded-full bg-swish-green px-8 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(0,0,0,0.35)] transition-transform hover:scale-105 active:scale-95"
      >
        Start Chat
      </button>
    </div>
  )
}
