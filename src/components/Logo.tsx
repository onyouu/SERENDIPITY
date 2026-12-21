import Link from "next/link";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="21" fill="none" stroke="#2A3557" strokeWidth="2" />
      <circle cx="32" cy="32" r="11" fill="none" stroke="#2A3557" strokeWidth="2" />
      <path d="M32 32 Q40 18 50 19" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="4.6" fill="#FBBF24" />
      <circle cx="40.5" cy="22.5" r="2.8" fill="#A78BFA" />
      <path d="M50 13.5 L51.6 17.4 L55.5 19 L51.6 20.6 L50 24.5 L48.4 20.6 L44.5 19 L48.4 17.4 Z" fill="#60A5FA" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-ink" aria-label="Serendipity 처음 화면">
      <LogoMark />
      <span className="serif text-lg">Serendipity</span>
    </Link>
  );
}
