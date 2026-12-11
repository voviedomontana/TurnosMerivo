"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  requestRecoveryAction,
  verifyRecoveryAction,
} from "@/modules/auth/recovery-actions";

export function RecoveryForms({ enabled }: { enabled: boolean }) {
  const [request, send, sending] = useActionState(requestRecoveryAction, {});
  const [verification, verify, verifying] = useActionState(
    verifyRecoveryAction,
    {},
  );
  return (
    <div className="access-form">
      <form
        action={send}
        className="access-form"
        aria-label="Solicitar recuperación"
      >
        <label>
          Email de tu cuenta
          <input
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        {request.message && (
          <p className="form-feedback" role="status">
            {request.message}
          </p>
        )}
        <Button type="submit" disabled={!enabled || sending}>
          {sending ? "Solicitando…" : "Solicitar código"}
        </Button>
      </form>
      <h2>Ya tengo el código</h2>
      <form
        action={verify}
        className="access-form"
        aria-label="Verificar recuperación"
      >
        <label>
          Email al que llegó el código
          <input
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        <label>
          Código de recuperación
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
          />
        </label>
        {verification.message && (
          <p className="form-feedback" role="status">
            {verification.message}
          </p>
        )}
        <Button type="submit" disabled={!enabled || verifying}>
          {verifying ? "Verificando…" : "Confirmar código"}
        </Button>
      </form>
    </div>
  );
}
