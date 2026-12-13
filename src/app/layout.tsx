import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "@/components/showcase/showcase.css";

export const metadata: Metadata = {
  title: "RouteBridge",
  description: "Approval-based transport fallback for students",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
