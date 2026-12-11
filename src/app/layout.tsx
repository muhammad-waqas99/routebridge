import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RouteBridge",
  description: "Approval-based transport fallback for students",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
