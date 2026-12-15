"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  renameUserAction,
  resetMfaAction,
  setAccessAction,
  setActiveAction,
  setPasswordAction,
} from "@/modules/platform/actions";
import { generatePassword } from "@/modules/platform/password";
import type {
  PlatformBusiness,
  PlatformUser,
} from "@/modules/platform/schemas";
import { useRun } from "./use-run";

const roleName = {
  owner: "Propietario",
  admin: "Administrador",
  barber: "Barbero",
};

export function UserCard({
  user,
  businesses,
}: {
  user: PlatformUser;
  businesses: PlatformBusiness[];
}) {
  const { run, pending, feedback } = useRun();
  const [password, setPassword] = useState("");
  const name = user.full_name ?? user.email;
  const summary = user.platform_admin
    ? "Propietario de todos los negocios"
    : user.access
        .flatMap((a) => {
          const business = businesses.find((b) => b.id === a.business_id);
          return business ? [`${business.name}: ${roleName[a.role]}`] : [];
        })
        .join(" · ") || "Sin acceso a ningún negocio";
  return (
    <details className="product-card user-card">
      <summary>
        <span>
          <strong>{name}</strong>
          <span>{user.email}</span>
        </span>
        <span>{summary}</span>
        <span className="role-badge">
          {!user.active
            ? "Bloqueado"
            : !user.platform_admin
              ? "Habilitado"
              : user.has_mfa
                ? "Con autenticador"
                : "Sin autenticador"}
        </span>
      </summary>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          const value = String(
            new FormData(event.currentTarget).get("full_name"),
          );
          run(() => renameUserAction(user.id, value));
        }}
      >
        <label>
          Nombre
          <input
            name="full_name"
            required
            maxLength={100}
            defaultValue={user.full_name ?? ""}
          />
        </label>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          Guardar
        </Button>
      </form>
      {!user.platform_admin && (
        <>
          <fieldset className="access-list">
            <legend>Acceso a cada negocio</legend>
            <p className="field-hint">
              Para unirlo a un barbero que ya figura en el equipo, primero
              guardá acá arriba exactamente el mismo nombre.
            </p>
            {businesses.map((business) => {
              const role = user.access.find(
                (a) => a.business_id === business.id,
              )?.role;
              return (
                <label key={business.id}>
                  {business.name}
                  <select
                    value={role === "owner" ? "admin" : (role ?? "")}
                    disabled={pending}
                    onChange={(e) => {
                      const next = e.target.value;
                      run(() =>
                        setAccessAction(
                          user.id,
                          business.id,
                          next === "admin" || next === "barber" ? next : null,
                        ),
                      );
                    }}
                  >
                    <option value="">Sin acceso</option>
                    <option value="barber">Barbero</option>
                    <option value="admin">Administrador</option>
                  </select>
                </label>
              );
            })}
          </fieldset>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => setPasswordAction(user.id, password));
            }}
          >
            <label>
              Nueva contraseña
              <input
                required
                minLength={10}
                maxLength={128}
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPassword(generatePassword())}
            >
              Generar
            </Button>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={pending}
            >
              Cambiar contraseña
            </Button>
          </form>
          <div className="modal-actions">
            {user.has_mfa && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (
                    window.confirm(
                      `¿Borrar el autenticador de ${name}? Va a entrar sólo con su contraseña.`,
                    )
                  )
                    run(() => resetMfaAction(user.id));
                }}
              >
                Restablecer autenticador
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (
                  !user.active ||
                  window.confirm(
                    `¿Bloquear a ${name}? No va a poder entrar a ningún negocio.`,
                  )
                )
                  run(() => setActiveAction(user.id, !user.active));
              }}
            >
              {user.active ? "Bloquear usuario" : "Habilitar usuario"}
            </Button>
          </div>
        </>
      )}
      {feedback}
    </details>
  );
}
