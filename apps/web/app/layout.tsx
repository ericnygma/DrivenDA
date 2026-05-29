import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Driven Dispatcher",
  description: "Production MVP dispatcher console for Driven."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
