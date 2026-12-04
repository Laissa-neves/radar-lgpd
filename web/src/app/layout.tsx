import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Radar LGPD", template: "%s | Radar LGPD" },
  description: "Varredura, classificação de risco e anonimização de dados pessoais, com portal do titular.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow"
        >
          Pular para o conteúdo
        </a>
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/" className="flex items-baseline gap-2 rounded-md text-lg font-semibold tracking-tight">
              <span aria-hidden="true" className="inline-block size-2.5 rounded-full bg-accent" />
              Radar LGPD
            </Link>
            <Nav />
          </div>
        </header>
        <Providers>
          <main id="conteudo" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
            {children}
          </main>
        </Providers>
        <footer className="border-t border-stone-200 bg-white">
          <p className="mx-auto max-w-5xl px-4 py-4 text-sm text-stone-600">
            Projeto de estudo. Todos os dados exibidos são fictícios.
          </p>
        </footer>
      </body>
    </html>
  );
}
