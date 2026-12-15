import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { logoutAction } from "@/modules/auth/actions";
import type { BusinessBrand } from "@/modules/businesses/branding";

export function AccessShell({
  children,
  signedIn = false,
  brand,
  homeHref = "/",
  sectionNav,
  platformOwner = false,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  brand?: BusinessBrand;
  homeHref?: string;
  /** Optional per-role section navigation for business pages. */
  sectionNav?: React.ReactNode;
  platformOwner?: boolean;
}) {
  return (
    <div className="product-shell" data-business-brand={brand?.key}>
      <header className="product-header">
        <BrandLogo href={homeHref} brand={brand} />
        <nav aria-label="Acceso">
          {signedIn ? (
            <>
              {platformOwner && <Link href="/consola">Consola</Link>}
              {platformOwner && <Link href="/app">Negocios</Link>}
              <Link href="/seguridad">Mi cuenta</Link>
              <form action={logoutAction}>
                <button className="text-link" type="submit">
                  Salir
                </button>
              </form>
            </>
          ) : (
            <Link href="/">Volver al inicio</Link>
          )}
        </nav>
      </header>
      {sectionNav}
      <main
        className={`product-main${sectionNav ? " has-staff-tabbar" : ""}`}
        id="contenido"
      >
        {children}
      </main>
      <footer className="product-footer">
        {brand?.name ?? "MERIVO"}
        {!brand && <span>Tu negocio. Tu equipo. Un mismo lugar.</span>}
      </footer>
    </div>
  );
}
