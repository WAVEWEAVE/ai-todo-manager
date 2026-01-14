import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AI 할일 관리 서비스",
    template: "%s | AI 할일 관리",
  },
  description: "AI가 도와주는 똑똑한 할 일 관리 서비스",
  keywords: [
    "할일 관리",
    "AI 할일",
    "일정 관리",
    "할 일 관리",
    "생산성",
    "업무 관리",
    "AI 어시스턴트",
    "할일 추적",
  ],
  authors: [{ name: "AI Todo Manager" }],
  creator: "AI Todo Manager",
  publisher: "AI Todo Manager",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/",
    title: "AI 할일 관리 서비스",
    description: "AI가 도와주는 똑똑한 할 일 관리 서비스",
    siteName: "AI 할일 관리",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI 할일 관리 서비스",
    description: "AI가 도와주는 똑똑한 할 일 관리 서비스",
    creator: "@aitodomanager",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    // Google Search Console, 네이버 웹마스터 등 검증 코드 추가 가능
    // google: "your-google-verification-code",
    // yandex: "your-yandex-verification-code",
    // yahoo: "your-yahoo-verification-code",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
