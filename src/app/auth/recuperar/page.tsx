import type { Metadata } from "next";
import Link from "next/link";
import { AccessShell } from "@/components/auth/shell";
import { RecoveryForms } from "@/components/auth/recovery-forms";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Recuperar acceso | Merivo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function RecoverPage() {
  const enabled = !!getSupabaseConfig();
  return (
    <AccessShell>
      <section className="product-card access-card">
        <Link className="back-link" href="/login">
          ← Volver al ingreso
        </Link>
        <p className="product-eyebrow">CUIDÁ TU ACCESO</p>
        <h1>Recuperá tu contraseña</h1>
        <p>
          Pedí un código al email de tu cuenta. El código se usa una sola vez y
          no crea una cuenta nueva. Nunca lo compartas.
        </p>
        <p>
          Si tenés autenticación en dos pasos, vas a necesitar también tu
          autenticador. Si perdiste ese dispositivo, contactá al administrador.
        </p>
        {!enabled && (
          <p role="status">
            La recuperación todavía no está disponible en este entorno.
          </p>
        )}
        <RecoveryForms enabled={enabled} />
      </section>
    </AccessShell>
  );
}
