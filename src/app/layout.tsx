import type { Metadata, Viewport } from "next";
import "./globals.css";
import { urlDoSite } from "@/lib/site";

const DESCRICAO = "Seu jogo da semana, organizado do convite ao ranking.";

export const metadata: Metadata = {
  metadataBase: new URL(urlDoSite()),
  title: { default: "PlayRound", template: "%s · PlayRound" },
  description: DESCRICAO,
  applicationName: "PlayRound",
  robots: { index: false, follow: false },
  openGraph: { type: "website", siteName: "PlayRound", title: "PlayRound", description: DESCRICAO, locale: "pt_BR" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "PlayRound", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0B" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        <div className="mx-auto w-full max-w-[480px] px-5 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">{children}</div>
      </body>
    </html>
  );
}
