# Cuenta gratuita Netlify: preparación del candidato

Fecha: 2026-12-04. Continuación del propietario tras completar personalmente el
ingreso/registro. Observaciones del panel web, sin leer credenciales o usar APIs
de sesión por fuera de la interfaz.

## Verificado

- Equipo voviedomontana, propietario identificado en el panel.
- Plan Free efectivo, USD 0.00 y 300 créditos por mes.
- 300/300 créditos disponibles, sin consumo mostrado en el período actual.
- El panel indica que no hay tarjeta guardada ni necesidad de ingresar pago.
- Sin dominios comprados, facturas o recibos mostrados.
- Vista de proyectos invita a crear la primera aplicación; no se creó un sitio.

No se contrató prueba paga, plan, recarga, IA, dominio o complemento. Estas
observaciones corresponden a Netlify; no verifican facturación de otros proveedores.

## Conexión GitHub preparada, no autorizada todavía

Se abrió Import from Git y Connect GitHub. La app oficial Netlify presenta el paso
Authorize para voviedomontana: verificar identidad, conocer recursos accesibles,
actuar en nombre del usuario y leer direcciones de email. No se pulsó Authorize.
Se solicita confirmación puntual porque crea autorización persistente nueva.

No se instala la app en repositorios por ese consentimiento preliminar. Si el
flujo continúa, revisar la pantalla real de instalación y sus permisos antes de
aprobar acceso exclusivamente a TurnosMerivo. No autorizar todos los repositorios.
No guardar URL/estado OAuth, códigos, tokens o datos privados en este informe.

## Estado preservado y trabajo posterior

- Sin sitio Netlify, variables remotas, secretos cargados o despliegue.
- Staging Vercel y Supabase sin modificaciones; reservas reales no habilitadas.
- Código de adaptación local conservado, aún sin nueva publicación en GitHub.
- Manifest NETLIFY_STAGING_TARGET_PENDING.json continúa sin sitio/origen y con
  aislamiento no confirmado; no rellenar identificadores inventados para pasarlo.
- Antes de importar/desplegar, revisar cómo impedir deploy inicial, forks y otras
  ramas; no asumir que el guard local existe en el commit remoto anterior.
- La publicación del lote local requiere revisión y autorización concreta; no se
  crea commit o push automáticamente por conectar una cuenta.

Este bloque sólo observa cuenta/plan y prepara una autorización revisable. No se
repiten pruebas de aplicación porque no hay cambios funcionales nuevos. Formato
documental y diff se comprueban tras escribir el informe; las suites del lote
anterior siguen documentadas en NETLIFY_PREPARATION_REPORT.md, no como tests nuevos.

## Actualización — instalación GitHub aprobada y comprobada

El propietario autorizó expresamente pulsar Install sólo para TurnosMerivo, con
lectura de código/metadatos y lectura/escritura de checks, estados de commits,
issues y pull requests. Se ejecutó esa acción una sola vez. El popup se cerró al
completar; no se repitió la instalación por la desaparición de esa pestaña.

Verificación posterior en GitHub Settings → Applications → Netlify, instalación
189103866: Only select repositories, un repositorio seleccionado,
voviedomontana/TurnosMerivo, sin cambios pendientes de guardar. Los permisos
coinciden con los aprobados. Netlify ya lista TurnosMerivo como importable.
La instalación de Vercel y otras instalaciones existentes no se modificaron.

Se inspeccionó el paso de configuración manual sin enviarlo. Borrador:

- Nombre propuesto: merivo-turnos-staging-free; no se afirma que esté reservado.
- Build: node scripts/netlify-build-guard.mjs && npm run build.
- Publicación: .next; Node: 24; ninguna clave o secreto cargado.
- Branch to publish continúa main, sólo como valor no enviado del formulario.
  No se convierte codex/staging-readiness en rama de producción para evitar el guard.

Netlify lee main, que sólo contiene documentación y no permite detectar el framework.
No se eligió setup mediante IA ni se pulsó Start building. Ese botón crea el sitio
y arranca un build; el flujo observado no ofrece una creación vacía separada.
La adaptación/guard local aún no está en el remoto, por lo que no se debe iniciar
la importación como si ya estuviera publicada.

Antes de autorizar publicación, revisar el lote local y sus secretos. Un push a
codex/staging-readiness puede disparar el Preview Vercel existente automáticamente:
su efecto debe incluirse en la aprobación o evitarse mediante un cambio de pipeline
autorizado por separado. Instalar Netlify no autoriza ese push, un merge a main,
un despliegue o cambiar el proyecto Vercel.

La propuesta posterior de NETLIFY_PUBLICATION_REVIEW.md evita ese efecto preparando
codex/netlify-readiness como rama independiente: el filtro Vercel actual la omite,
comprobado mediante consulta de metadata y ensayo sin red. Se confirmó también
Hobby activo en merivo-group, sin leer datos de pago ni modificar planes.
El formulario Netlify continúa sin enviar; no existe todavía sitio o despliegue.
