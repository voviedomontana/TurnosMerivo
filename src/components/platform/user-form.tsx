"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createUserAction } from "@/modules/platform/actions";
import { generatePassword } from "@/modules/platform/password";
import type { PlatformBusiness } from "@/modules/platform/schemas";
import { useRun } from "./use-run";

export function UserForm({ businesses }: { businesses: PlatformBusiness[] }) {
  const { run, pending, feedback } = useRun();
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <form
      className="access-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const email = String(data.get("email")).trim();
        const role = String(data.get("role"));
        setCreated("");
        run(
          () =>
            createUserAction({
              email,
              fullName: String(data.get("name")),
              password,
              businessId: String(data.get("business")) || null,
              role: role === "admin" || role === "barber" ? role : null,
            }),
          () => {
            setCreated(
              `Ingresá en ${window.location.origin}/login\nUsuario: ${email}\nContraseña: ${password}`,
            );
            setCopied(false);
            setPassword("");
            form.reset();
          },
        );
      }}
    >
      <label>
        Nombre
        <input name="name" required maxLength={100} autoComplete="off" />
      </label>
      <p className="field-hint">
        Si el barbero ya figura en el equipo, usá exactamente el mismo nombre:
        se une a su perfil y conserva sus turnos.
      </p>
      <label>
        Email (es su usuario)
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="off"
        />
      </label>
      <label>
        Contraseña
        <input
          name="new-user-password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="off"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="visit-link"
        onClick={() => setPassword(generatePassword())}
      >
        Generar una contraseña
      </button>
      <div className="field-row">
        <label>
          Negocio
          <select name="business" defaultValue={businesses[0]?.id ?? ""}>
            <option value="">Ninguno todavía</option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rol
          <select name="role" defaultValue="barber">
            <option value="barber">Barbero</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
      </div>
      {feedback}
      {created && (
        <div className="credentials">
          <pre>{created}</pre>
          <button
            type="button"
            className="visit-link"
            onClick={() =>
              void navigator.clipboard
                .writeText(created)
                .then(() => setCopied(true))
            }
          >
            {copied ? "Copiado" : "Copiar datos de acceso"}
          </button>
        </div>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Creando…" : "Crear usuario"}
      </Button>
    </form>
  );
}
