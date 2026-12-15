"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  saveBusinessAction,
  setPublicPageAction,
} from "@/modules/platform/actions";
import { suggestSlug, type PlatformBusiness } from "@/modules/platform/schemas";
import { useRun } from "./use-run";

export function BusinessForm() {
  const { run, pending, feedback } = useRun();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const address = slug ?? suggestSlug(name);
  return (
    <form
      className="access-form"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            saveBusinessAction({
              id: null,
              name,
              slug: address,
              status: "active",
            }),
          () => {
            setName("");
            setSlug(null);
          },
        );
      }}
    >
      <label>
        Nombre del negocio
        <input
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Dirección web: /b/{address || "…"}
        <input
          required
          minLength={3}
          maxLength={40}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          title="Minúsculas, números y guiones"
          value={address}
          onChange={(e) => setSlug(e.target.value)}
        />
      </label>
      {feedback}
      <Button type="submit" disabled={pending}>
        Crear negocio
      </Button>
    </form>
  );
}
export function BusinessRow({ business }: { business: PlatformBusiness }) {
  const { run, pending, feedback } = useRun();
  const active = business.status === "active";
  const save = (name: string, status: "active" | "suspended") =>
    run(() =>
      saveBusinessAction({ id: business.id, name, slug: null, status }),
    );
  return (
    <details className="product-card user-card">
      <summary>
        <span>
          <strong>{business.name}</strong>
          <span>/b/{business.slug}</span>
        </span>
        <span>
          {business.public_page
            ? "Página pública abierta"
            : "Página pública cerrada"}
        </span>
        <span className="role-badge">{active ? "Activo" : "Suspendido"}</span>
      </summary>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name"));
          save(name, active ? "active" : "suspended");
        }}
      >
        <label>
          Nombre
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={business.name}
          />
        </label>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          Guardar
        </Button>
      </form>
      <div className="modal-actions">
        {active && (
          <Button asChild size="sm">
            <Link href={`/app/${business.id}`}>Entrar al negocio</Link>
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            run(() => setPublicPageAction(business.id, !business.public_page))
          }
        >
          {business.public_page
            ? "Cerrar página pública"
            : "Abrir página pública"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (
              !active ||
              window.confirm(
                `¿Suspender ${business.name}? Su equipo deja de tener acceso hasta que lo reactives.`,
              )
            )
              save(business.name, active ? "suspended" : "active");
          }}
        >
          {active ? "Suspender" : "Reactivar"}
        </Button>
      </div>
      {feedback}
    </details>
  );
}
