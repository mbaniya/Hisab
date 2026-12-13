import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hisab · Shop management",
  description: "Daily sales, stock and processing for a meat shop in Nepal.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
