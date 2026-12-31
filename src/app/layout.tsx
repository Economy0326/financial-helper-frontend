import type { Metadata } from "next";
import type { ReactNode } from "react";

import "pretendard/dist/web/variable/pretendardvariable.css";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: {
    default: "금융도우미",
    template: "%s | 금융도우미",
  },
  description:
    "공식 금융문서를 검색하고, 출처가 표시된 상담 안내문을 저장해 다시 확인할 수 있는 금융도우미",
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({
  children,
}: RootLayoutProps) {
  return (
    <html lang="ko">
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
