import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-plex", display: "swap", preload: false });

const description = "AI가 답할 때 여러 분야에서 함께 떠올리는 이름을 환승역 삼아, 서로 무관해 보이던 것들의 연결을 탐색하는 인터랙티브 노선도입니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Serendipity: AI가 이어 놓은 세계의 지도", template: "%s | Serendipity" },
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
