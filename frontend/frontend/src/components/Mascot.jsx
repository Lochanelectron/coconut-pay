export default function Mascot({ size = 140 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Coconut mascot">
      <circle cx="50" cy="55" r="38" fill="#6b4423" stroke="#4a2e16" strokeWidth="3" />
      <ellipse cx="36" cy="48" rx="6" ry="8" fill="white" />
      <ellipse cx="62" cy="48" rx="6" ry="8" fill="white" />
      <circle cx="38" cy="50" r="3" fill="#2b2b2b" />
      <circle cx="64" cy="50" r="3" fill="#2b2b2b" />
      <path d="M36 68 Q50 80 64 66" stroke="#faf3e3" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 18 Q42 4 30 8 M50 18 Q58 2 72 8" stroke="#2f6b3a" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}