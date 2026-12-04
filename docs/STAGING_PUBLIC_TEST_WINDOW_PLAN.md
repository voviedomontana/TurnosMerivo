# Ventana de prueba pública sintética — 2026-12-04

## Propuesta concreta preparada, no ejecutada

Preview READY del commit 9b7d73c, con conexión restringida y claves de staging.
Destino Supabase exclusivo: kuqtskhtsvpluhalxiav. El gate permanece cerrado al
preparar este plan; no se modifican cuentas, MFA, invitaciones o permisos.

Usar únicamente el negocio sintético existente stg-4ebf532c-f2d5-407d-a, con un
profesional activo, catálogo asociado, un plan y siete jornadas ya disponibles.
No crear un tenant, usuario Auth, membresía o supuesto cliente real como fixture.

Ventana propuesta: 60 minutos desde la apertura, alias HTTPS exacto de la rama
codex/staging-readiness. Mantener SSO; no habilitar disposable ni producción.
Habilitar public_booking_enabled sólo en ese fixture y asignar aviso explícito
synthetic-staging-test-20261204-v1; no representa aviso legal aprobado para datos
reales. Conservar auto_confirm y cutoffs existentes. El otro negocio permanece
deshabilitado. Todo dato ingresado será ficticio.

Auxiliar privado preparado para abrir/cerrar con raíz exclusiva del negocio,
revalidación de estado, versiones y auditoría system. Guarda antes los campos que
cambia, no elimina auditoría o reservas y rechaza extensión/reapertura silenciosa.
El gate vence por sí mismo en PostgreSQL aunque se interrumpa la prueba. Al terminar
se cierra además explícitamente y se restauran bandera/aviso del fixture con nueva
versión/auditoría. La finalización conserva la historia, no borra fixtures.

## Primera sesión y límites

1. Verificar protección y abrir la ventana autorizada.
2. Navegar al fixture, consultar profesional/servicios/horarios, preparar reserva
   futura respetando cutoffs y usar contactos ficticios.
3. Cuando aparezca Turnstile, el propietario realiza la interacción humana. No se
   resuelve CAPTCHA automáticamente, no se usa clave dummy ni respuesta simulada.
4. Comprobar creación, enlace seguro sin valores en logs, persistencia y auditoría,
   reintento autorizado y autogestión/cancelación dentro del mismo circuito.
5. Probar dos clientes por el mismo horario si se pueden completar ambos desafíos
   humanos; resultados de concurrencia requieren evidencia real, no se infieren.
6. Cancelar turnos sintéticos por el motor autorizado y cerrar la ventana; confirmar
   gate false, fixture deshabilitado y ausencia de nuevas reservas activas de la sesión.

La carrera con administrador y el E2E administrativo alojado están bloqueados por
el manifiesto anterior perdido de sesiones/contraseñas/MFA de usuarios ficticios.
No se falsifican claims, se recrean factores ni se usa postgres como sustituto del
actor administrativo de una prueba end-to-end. Requieren resolver ese acceso por
separado; las pruebas independientes locales ya aprobadas no prueban ese recorrido
alojado. Si la prueba humana falla, se documenta y se cierra el gate igualmente.

No abrir para visitantes reales, desplegar código nuevo, ampliar grants, crear
bypass persistente o modificar datos/cuentas del propietario por esta ventana.
No se ejecutó todavía ninguna escritura de este plan; necesita autorización
específica de apertura temporal y uso sintético antes de activar el gate.
