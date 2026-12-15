import Link from "next/link";
import { AccessShell } from "@/components/auth/shell";
import { MfaForm, PasswordForm } from "@/components/auth/forms";
import { requirePageSession } from "@/modules/auth/page-session";
import { sessionClient } from "@/modules/auth/service";
import { logoutAction } from "@/modules/auth/actions";
import { Button } from "@/components/ui/button";
export const dynamic = "force-dynamic";
export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { me, aal } = await requirePageSession();
  const client = await sessionClient();
  const { data, error } = await client.auth.mfa.listFactors();
  const factor = data?.totp.find((f) => f.status === "verified");
  const owner =
    me.platform_admin || me.memberships.some((m) => m.role === "owner");
  const query = await searchParams;
  const passwordEnabled = !error && (!factor || aal === "aal2");
  return (
    <AccessShell signedIn platformOwner={me.platform_admin}>
      <Link className="back-link" href="/app">
        ← Volver
      </Link>
      <section className="product-title">
        <h1>
          Mi cuenta<span>.</span>
        </h1>
        <p>{me.email}</p>
      </section>
      <div className="business-grid">
        {(owner || factor) && (
          <section className="product-card security-card">
            <h2>Autenticador</h2>
            <p>
              {owner
                ? "Protege tu cuenta de propietario y es obligatorio. Se configura una sola vez con una app como Google Authenticator."
                : "Para entrar no lo necesitás. Sólo se pide para cambiar la contraseña desde acá."}
            </p>
            {aal === "aal2" ? (
              <p className="form-feedback">
                Autenticador verificado en esta sesión.
              </p>
            ) : error ? (
              <p role="status">
                No pudimos consultar tu autenticador. Intentá nuevamente.
              </p>
            ) : (
              <MfaForm factorId={factor?.id} />
            )}
          </section>
        )}
        <section className="product-card security-card">
          <h2>Contraseña y sesiones</h2>
          {!passwordEnabled && (
            <p className="field-hint">
              Verificá tu autenticador para cambiar la contraseña. Si perdiste
              el teléfono, pedile al propietario que lo restablezca.
            </p>
          )}
          <PasswordForm enabled={passwordEnabled} />
          {query.error && (
            <p role="status">
              No pudimos cerrar la sesión. Intentá nuevamente.
            </p>
          )}
          <form action={logoutAction} className="session-actions">
            <input type="hidden" name="scope" value="global" />
            <Button type="submit" variant="outline">
              Cerrar sesión en todos los dispositivos
            </Button>
          </form>
          <p className="field-hint">
            Los tokens de acceso ya emitidos pueden seguir vigentes hasta su
            vencimiento, como máximo una hora.
          </p>
        </section>
      </div>
    </AccessShell>
  );
}
