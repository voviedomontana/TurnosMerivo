import Image from "next/image";
import type { BusinessBrand } from "@/modules/businesses/branding";

export function BrandLogo({
  footer = false,
  href = "#inicio",
  brand,
}: {
  footer?: boolean;
  href?: string;
  brand?: BusinessBrand;
}) {
  if (brand?.key === "session")
    return (
      <a
        className="brand brand-session"
        href={href}
        aria-label={`${brand.name}, inicio`}
      >
        <span
          className="session-logo-window"
          role="img"
          aria-label={brand.name}
        >
          <Image
            className="session-logo-source"
            src={brand.logoSource}
            alt=""
            aria-hidden="true"
            width={900}
            height={1600}
            unoptimized
            priority={!footer}
          />
        </span>
      </a>
    );
  return (
    <a
      className={`brand${footer ? " footer-brand" : ""}`}
      href={href}
      aria-label="TurnosMerivo, inicio"
    >
      <Image
        className="brand-logo"
        src="/brand/merivo-logo.png"
        alt="Merivo, diamante rojo y nombre dorado"
        width={150}
        height={150}
        unoptimized
        priority={!footer}
      />
      <span className="brand-name">
        Turnos<span className="brand-light">Merivo</span>
        <span className="brand-dot">.</span>
      </span>
    </a>
  );
}
