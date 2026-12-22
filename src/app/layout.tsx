import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-plex", display: "swap", preload: false });

const description = "좋아하는 것을 적으면 전혀 다른 분야에서 해 볼 만한 것 세 가지를 찾아 줍니다. 왜 나왔는지는 두 분야의 AI 답변 순위에 함께 있는 이름으로 보여 줍니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Serendipity: 좋아하는 걸 적으면 안 해 본 걸 찾아 줘요", template: "%s | Serendipity" },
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
