import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "@fontsource-variable/outfit/index.css";
import "./globals.css";
import "./experience.css";
import "./workspaces.css";

export const metadata: Metadata = {
  title: "RouteBridge",
  description: "Approval-based transport fallback for students",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{const root=document.documentElement;const mode=localStorage.getItem('routebridge-theme')||'system';root.dataset.themeMode=mode;root.dataset.theme=(mode==='dark'||(mode==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))?'dark':'light';root.dataset.sidebar=localStorage.getItem('routebridge-sidebar')==='compact'?'compact':'full'}catch{}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
