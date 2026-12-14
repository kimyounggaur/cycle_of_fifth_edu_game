import type { Metadata, Viewport } from "next";
import "@fontsource/jua/400.css";
import "@fontsource/gowun-dodum/400.css";
import "@fontsource/fredoka/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "오도의 시계탑",
  description: "열두 시 5도권 — 시계판으로 5도권을 배우는 놀이",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F2E7",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
