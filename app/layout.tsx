import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tray check | Live video and detection prototype",
  description: "Two live camera feeds with in-browser object detection and human review.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
