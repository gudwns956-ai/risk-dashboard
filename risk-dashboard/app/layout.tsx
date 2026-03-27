import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "금융시장 리스크 감시",
  description: "실시간 금융시장 리스크 모니터링 대시보드",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
