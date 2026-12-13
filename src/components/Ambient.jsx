// Slow-drifting glow and a few rising hearts behind the menus.
const HEARTS = Array.from({ length: 10 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  delay: `${(i * 1.7) % 12}s`,
  duration: `${11 + ((i * 3) % 7)}s`,
  size: `${10 + ((i * 7) % 14)}px`,
}))

export default function Ambient() {
  return (
    <div className="ambient" aria-hidden="true">
      <span className="blob b1" />
      <span className="blob b2" />
      <span className="blob b3" />
      {HEARTS.map((h, i) => (
        <i
          key={i}
          className="float-heart"
          style={{ left: h.left, animationDelay: h.delay, animationDuration: h.duration, fontSize: h.size }}
        >
          ♥
        </i>
      ))}
    </div>
  )
}
