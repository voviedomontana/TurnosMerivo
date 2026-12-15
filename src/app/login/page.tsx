import { AccessShell } from "@/components/auth/shell";
import { LoginForm } from "@/components/auth/forms";
import { getSupabaseConfig } from "@/lib/supabase/config";
export const dynamic = "force-dynamic";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const enabled = !!getSupabaseConfig();
  const query = await searchParams;
  return (
    <AccessShell>
      <section className="product-card access-card login-card">
        <h1>Ingresar</h1>
        {(!enabled || query.unavailable) && (
          <p className="form-feedback" role="status">
            El ingreso no está disponible en este momento. Intentá de nuevo en
            unos minutos.
          </p>
        )}
        <LoginForm enabled={enabled} />
        <p className="field-hint">
          ¿Olvidaste tu contraseña o no tenés usuario? Pedíselo al propietario.
        </p>
      </section>
    </AccessShell>
  );
}
