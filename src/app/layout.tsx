import type { Metadata, Viewport } from "next";
import { Gowun_Batang, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";

const gowun = Gowun_Batang({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-gowun", display: "swap", preload: false });
const plex = IBM_Plex_Sans_KR({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--font-plex", display: "swap", preload: false });

// Explicit URL first, then the URL Vercel provides at build time, then local development.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Serendipity — 예상하지 못한 연결을 발견하는 탐색 엔진", template: "%s · Serendipity" },
  description:
    "AI 서비스 6곳의 실제 답변에서 관측된 관계망을 따라 걸으며, 서로 먼 분야 사이의 연결과 새 아이디어를 발견합니다. 출처: GenRank.com",
  openGraph: {
    title: "Serendipity — Discover what you didn't know you were looking for",
    description: "실제 AI 답변 관계망을 탐험하며 서로 다른 분야 사이에서 새로운 아이디어를 발견하는 탐색 서비스. 출처: GenRank.com",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
    locale: "ko_KR",
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: { icon: "/logo.svg" },
};

export const viewport: Viewport = { themeColor: "#0b1020", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${gowun.variable} ${plex.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
