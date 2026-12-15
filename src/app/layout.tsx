import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import { getSupabaseConfig } from "@/lib/supabase/config";
import "./globals.css";
import "./staff.css";

// Self-hosted at build time; only the Session business theme references them,
// so other tenants and the platform keep their own typography.
const sessionSans = Inter({
  subsets: ["latin"],
  variable: "--font-session-sans",
  display: "swap",
  preload: false,
});
const sessionSerif = Lora({
  subsets: ["latin"],
  style: ["italic"],
  weight: ["400"],
  variable: "--font-session-serif",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  icons: { icon: "/brand/merivo-logo.png", apple: "/brand/merivo-logo.png" },
  title: "TurnosMerivo | Más tiempo para tu oficio",
  description:
    "Estamos creando una forma más simple de gestionar los turnos de tu barbería. Conocé el proyecto TurnosMerivo.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  getSupabaseConfig();
  return (
    <html
      lang="es-AR"
      className={`${sessionSans.variable} ${sessionSerif.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
