# Turnstile de staging — preparación manual

## Estado vigente — 2026-12-04

Actualización posterior: Site key y Secret cargadas únicamente a Preview y rama
codex/staging-readiness; Secret usa BOOKING_TURNSTILE_SECRET. Compatibilidad,
validación nueva y pendientes en STAGING_PREVIEW_CONFIGURATION_REPORT.md.
No se desplegó ni se abrió el gate. Las etapas siguientes conservan el historial.

Cuenta creada por el usuario. Después de preparar el formulario y solicitar
confirmación, el usuario indicó haber terminado; se observó el aviso de creación
exitosa y se verificó un único widget merivo-turnos-staging en la cuenta.
Configuración comprobada en el detalle: Managed, un solo hostname permitido
merivo-turnos-staging-git-codex-staging-readiness-merivo-group.vercel.app y
pre-clearance desactivado. No se cambiaron dominios, DNS, planes ni gates.

La Site key pública se guardó en el destino local ignorado
.private/staging-activation/turnstile-site-key.txt. Se deja el panel de claves
disponible para que el propietario guarde la Secret key en su gestor y en
.private/staging-activation/turnstile-secret.txt, sin valores por chat. No se
copió esa credencial a código versionado, Vercel o PostgreSQL. No se rotaron claves.

Verificación posterior del mismo día: el usuario guardó la Secret key en el archivo
de Site key. Se detectó por comparación con el identificador público verificado;
Siteverify devolvió invalid-input-response para esa credencial y, como control,
invalid-input-secret para una clave aleatoria inválida. Ninguna respuesta de prueba
fue aceptada. Se trasladó el archivo a turnstile-secret.txt sin sobrescribir otro
secreto y se restauró la Site key pública conocida. Se repitió la comprobación
desde el archivo corregido con el mismo resultado. Ambos archivos están ignorados.
No se imprimieron valores en esta verificación ni se enviaron tokens de clientes.

Este resultado reconoce la credencial y verifica rechazo de una respuesta inválida;
no demuestra todavía un desafío real exitoso, su asociación al hostname, acción o
cdata, ni la integración Vercel. La evidencia sin valores se conserva en
.private/staging-activation/turnstile-probe-result.json. No se cargaron variables
en Vercel ni se abrió el gate como consecuencia de este probe.

La creación no equivale a integración validada. Faltan la carga segura de secretos
sólo Preview, custodia y conexión restringida, deployment revisado y pruebas reales
de desafío/hostname/acción/cdata, cuotas persistentes y fallos cerrados. El circuito
público permanece cerrado. La guía histórica siguiente conserva el procedimiento.

Estado 2026-11-03: el usuario confirmó que todavía no tiene cuenta Cloudflare ni
widget Turnstile. No se creó cuenta, recurso o clave; no se cambió DNS ni hosting.
El adaptador de la aplicación existe; faltan proveedor y validación alojada real.

Revalidado 2026-12-03: cuenta y widget siguen pendientes. Se comprobó que el alias
propuesto abajo apunta al Preview protegido dpl_Fj6MxDN5Kw1GoLLfmqjigFw8MxRg.
Si el panel solicita región del widget, usar Rest of World para este piloto.

## Pasos del propietario

1. Crear personalmente una cuenta en [Cloudflare](https://dash.cloudflare.com/sign-up)
   y completar su verificación. No compartir contraseña ni códigos con el agente.
2. En el panel, entrar en Turnstile → Add widget. Nombre sugerido:
   merivo-turnos-staging. Usar modo Managed y mantener pre-clearance desactivado.
   No contratar planes ni agregar zonas/DNS para este paso.
3. Agregar únicamente el hostname de staging acordado, sin https, rutas ni puerto.
   Se propone el alias estable de la rama ya emitido por Vercel:
   merivo-turnos-staging-git-codex-staging-readiness-merivo-group.vercel.app.
   No agregar vercel.app, localhost ni habilitar Any Hostname.
4. Crear el widget y conservar su Site key y Secret key en un gestor privado. La
   primera identifica el widget públicamente; la segunda es una credencial privada.
   No pegarlas en el chat ni incluir capturas con la Secret key.
5. Avisar que el widget está creado. No habilitar todavía reservas ni modificar
   cuentas, MFA, claves Supabase o configuraciones de producción.

El alias es una propuesta de origen operativo, no una configuración aplicada. Antes
de usarlo hay que comprobar destino/commit y protección, y hacer coincidir exactamente
PUBLIC_BOOKING_ORIGIN y hostname de Siteverify. El informe de activación conserva
el origen del deployment anterior como evidencia; no se cambia silenciosamente.

## Configuración posterior, sólo Preview

- PUBLIC_BOOKING_TURNSTILE_SITE_KEY: Site key del widget de staging.
- PUBLIC_BOOKING_TURNSTILE_SECRET: Secret key como secreto de Vercel.
- PUBLIC_BOOKING_ORIGIN: origen HTTPS exacto verificado del staging elegido.

No copiar la clave privada a NEXT_PUBLIC_, Git, scripts versionados, URLs o logs.
No hace falta enviar valores por el chat. El agente podrá preparar la carga por
un canal privado una vez existente el widget y revisado el destino. Un cambio de
dominio exige revisar conjuntamente allowlist del proveedor y origen del backend.

## Criterios para dar el paso por validado

Probar en el Preview protegido: desafío real aceptado, desafío ausente/inválido/
reutilizado/vencido rechazado, hostname/acción/cdata incorrectos rechazados y fallo
del proveedor cerrado. Mantener cuotas persistentes, extracción fiable de red y
verificación externa antes de locks SQL. Usar exclusivamente fixtures sintéticos;
el gate temporal exige además conexión restringida, claves y pruebas de custodia.
Crear un widget no demuestra estas garantías ni autoriza captar datos reales.

Fuentes oficiales: [configuración en el dashboard](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/),
[hostnames](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
y [validación en servidor](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
