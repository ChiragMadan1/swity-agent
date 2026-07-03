import swityAvatar from './assets/swity-avatar.png'

export default function TransitionOverlay({ onDone }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-swish-cream animate-[overlay-fade_0.35s_ease-in_0.5s_forwards]"
      onAnimationEnd={(e) => {
        // Only react to this container's own fade-out finishing, not the
        // avatar's grow animation bubbling up from the child <img>.
        if (e.target === e.currentTarget) onDone()
      }}
    >
      <img
        src={swityAvatar}
        alt=""
        aria-hidden="true"
        className="h-28 w-28 rounded-full border-4 border-white object-cover shadow-[0_8px_24px_rgba(0,0,0,0.35)] animate-[avatar-grow_0.6s_ease-out_forwards]"
      />
    </div>
  )
}
