import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({ weight: ["400", "600", "700"], subsets: ["latin"], variable: "--font-plex", display: "swap", preload: false });

const description = "좋아하는 것을 적으면, 여러 분야의 AI 답변 순위에 함께 오른 것들을 환승역 삼아 낯선 분야까지 가는 길을 찾아 줍니다. 도착하면 오늘 해 볼 하나를 고릅니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Serendipity: 좋아하는 것에서 타고 낯선 곳에서 내리는 노선도", template: "%s | Serendipity" },
  description,
  openGraph: { siteName: "Serendipity", locale: "ko_KR", type: "website", images: [{ url: "/og", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/og"] },
  icons: { icon: "/logo.svg" },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={plex.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
