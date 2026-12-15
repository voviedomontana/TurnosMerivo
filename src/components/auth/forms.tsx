"use client";
import { useActionState, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  loginAction,
  enrollAction,
  verifyAction,
  passwordAction,
  type ActionState,
} from "@/modules/auth/actions";
import { mfaQrImageSource } from "@/modules/auth/qr-code";

function Feedback({ state }: { state: ActionState }) {
  return state.message ? (
    <p className="form-feedback" role="status">
      {state.message}
    </p>
  ) : null;
}
export function LoginForm({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState(loginAction, {});
  const [visible, setVisible] = useState(false);
  // Kept after a failed attempt, so only the password is typed again.
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="access-form">
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          maxLength={254}
        />
      </label>
      <label>
        Contraseña
        <input
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={10}
          maxLength={128}
        />
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={visible}
          onChange={(event) => setVisible(event.target.checked)}
        />
        Ver lo que escribo
      </label>
      <Feedback state={state} />
      <Button disabled={!enabled || pending} type="submit">
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
    </form>
  );
}
export function MfaForm({ factorId }: { factorId?: string }) {
  const [enrollment, enroll, pendingEnroll] = useActionState(enrollAction, {});
  const [state, verify, pending] = useActionState(verifyAction, {});
  const currentFactor = factorId || enrollment.factorId;
  return (
    <div className="access-form">
      {!factorId && (
        <form action={enroll}>
          <Button type="submit" disabled={pendingEnroll}>
            {pendingEnroll ? "Preparando…" : "Configurar autenticador"}
          </Button>
          <Feedback state={enrollment} />
        </form>
      )}
      {enrollment.qr && (
        <div className="mfa-setup">
          <Image
            src={mfaQrImageSource(enrollment.qr)}
            width={224}
            height={224}
            unoptimized
            alt="Código QR para configurar tu autenticador"
          />
          <p>
            Escaneá el QR con tu aplicación de autenticación. También podés
            ingresar esta clave manualmente:
          </p>
          <code>{enrollment.secret}</code>
          <p>No compartas esta clave.</p>
        </div>
      )}
      {currentFactor && (
        <form action={verify} className="access-form">
          <input type="hidden" name="factorId" value={currentFactor} />
          <label>
            Código de 6 dígitos
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              maxLength={6}
              minLength={6}
              required
            />
          </label>
          <Feedback state={state} />
          <Button type="submit" disabled={pending}>
            {pending ? "Verificando…" : "Verificar y continuar"}
          </Button>
        </form>
      )}
    </div>
  );
}
export function PasswordForm({ enabled = true }: { enabled?: boolean }) {
  const [state, action, pending] = useActionState(passwordAction, {});
  return (
    <form action={action} className="access-form">
      <label>
        Nueva contraseña
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          disabled={!enabled}
          required
          minLength={10}
          maxLength={128}
        />
      </label>
      <p className="field-hint">Usá al menos 10 caracteres.</p>
      <Feedback state={state} />
      <Button type="submit" variant="outline" disabled={!enabled || pending}>
        Actualizar contraseña
      </Button>
    </form>
  );
}
