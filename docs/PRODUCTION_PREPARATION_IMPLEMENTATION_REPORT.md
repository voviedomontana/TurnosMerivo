# Preparación productiva — implementación PR-01

Fecha operativa: 2026-12-08, America/Argentina/Buenos_Aires. Los nombres de
artefactos usan timestamps UTC y pueden indicar 2026-12-09.

El usuario pidió «avanza con todo para subirlo a produccion», aprobó la organización
Merivo y proporcionó el domicilio público del responsable. Se implementa el
contrato productivo propuesto; la apertura a clientes sigue condicionada a la
configuración privada y las validaciones operativas pendientes. No se habilita
producción utilizando el modo de staging o un desafío sintético en Internet.

## 1. Infraestructura preparada

- Supabase: merivo-turnos-production, vdcqybdjsmwapvkoghqj, organización Merivo,
  us-east-1, ACTIVE_HEALTHY; motor 17.12.0.002. Base nueva y vacía, sin migraciones,
  usuarios, MFA, fixtures o clientes cargados por este bloque.
- Netlify: merivo-turnos, sitio 6caa772f-4d9e-410e-86d2-b9469ae12e62; origen
  reservado https://merivo-turnos.netlify.app. Creado sin Git, secretos o deploy.
  Se verificó en UI Private para producción y previews.
  Cuenta existente verificada Free, credit-free, 300 créditos; sin cambio de plan.
- Rama de trabajo: codex/production-readiness desde 8bdb9ce, conservando los cambios
  documentales previos. Main y las ramas anteriores no se modifican.
- Staging kuqtskhtsvpluhalxiav permanece separado y cerrado; no se aplica allí
  la migración nueva. Ecosistema Merivo y la instancia local del propietario
  permanecen fuera de las operaciones de este bloque.

Crear recursos vacíos no acredita una aplicación desplegada ni habilita reservas.
La tarifa y los límites Free de Netlify se contrastaron con su
[página oficial](https://www.netlify.com/pricing/); no se activó recarga, dominio o
complemento pago. Falta medir el uso del circuito alojado antes de afirmar que el
presupuesto alcanza sostenidamente.

## 2. Contrato de build y runtime

El guard admite staging existente y producción separada. Producción exige contexto
production, rama codex/production-readiness, sitio UUID coincidente y origen HTTPS
canónico sin prefijos de preview. Se rechazan Vercel, PR, forks/contextos ajenos,
identificadores incompletos y la reutilización del sitio o base de staging.

Next incorpora cinco identificadores públicos al artefacto: sitio, contexto, rama,
origen y referencia de base productiva. El runtime debe coincidir con ese sello y
con NEXT_PUBLIC_SUPABASE_URL. Ninguna clave se incorpora a next.config.env.

Las claves privadas productivas deben utilizar BOOKING_*; los aliases históricos
siguen admitidos para staging. Se conservan separación criptográfica, Turnstile
real, cuotas compartidas, red Netlify directa, cookies y comprobaciones de origen.

Producción requiere PUBLIC_BOOKING_PRIVACY_NOTICE_VERSION y
PUBLIC_BOOKING_PRIVACY_NOTICE_TEXT, texto plano aprobado, con versión coincidente
con el negocio. Ausencia o discrepancia falla cerrada. El formulario recibe sólo
ese texto público, sin keyring ni configuración privada; React lo escapa. Los
textos de prueba se conservan en staging y se sustituyen en producción. La API
comprueba la versión al emitir un intento nuevo; SQL valida el aviso de una nueva
reserva después de autorizar la capacidad. Un replay histórico autorizado conserva
su versión original del aviso; no se bloquea por un aviso HTTP más reciente.

El transporte conserva If-Match y su copia exacta; sólo acepta el fallback bajo
el despliegue sellado. No calcula versiones actuales como sustituto. Se mantienen
autorización, validadores, 428/412/409 y replays.

## 3. Migración nueva, todavía no aplicada remotamente

20261208235418_production_public_gate.sql; las 21 fuentes anteriores permanecen
intactas. Los negocios nuevos pasan a public_booking_enabled=false por defecto;
no se actualizan los valores de negocios existentes.

El registro privado app.public_booking_runtime incorpora production_enabled=false
y un vínculo completo de origen/sitio/base. Una vez configurado, ese vínculo es
inmutable mediante UPDATE. No puede coexistir con disposable o staging_enabled;
un cambio de hosting/origen exige una evolución explícita, no una edición casual.

Único permiso adicional: EXECUTE app_internal.public_production_ready(text,uuid,text)
para app_server, lectura booleana. No hay SELECT de tablas, setter público ni
permisos nuevos para anon/authenticated/service_role. Definer con search_path
vacío y objetos calificados; helpers y triggers privados sin EXECUTE de aplicación.

El backend propaga origen/sitio/base mediante set_config(...,true) en cada
transacción; limpia los tres campos cuando no corresponde producción. Es contexto
de despliegue, no identidad ni autorización de usuario/tenant.

Las mutaciones de reservas vuelven a consultar el gate VOLATILE después de esperar
la raíz existente. Se conserva el orden de locks y no se efectúan llamadas externas
durante ellos. Un cierre rechaza una reserva que esperaba la raíz y hace rollback.
No se promete drenar operaciones previamente autorizadas: lecturas o emisión de
intentos pueden terminar después del cierre, sin autorizar reservas mientras esté
cerrado. Operaciones que ya superaron la revalidación pueden terminar su transacción.

Activación futura: primero configuración privada, aviso, claves, tenant y pruebas;
después el operador configura el vínculo y habilita el gate con auditoría. Cierre:
production_enabled=false. No existe endpoint público de mantenimiento.

## 4. Pruebas y correcciones del propio ensayo

- Migraciones y pgTAP: 697 aserciones PASS sobre PostgreSQL 17.12.0.002.
- Conexiones PostgreSQL independientes: 72 escenarios PASS, incluido un cierre
  productivo durante espera de raíz; ninguna reserva persistida en ese caso.
- Regresión S1/S2, catálogo, clientes, horarios, agenda, asistencia, reseñas,
  SQL/HTTP/E2E, móvil, MFA, replays y respuestas perdidas: PASS en descartable.
- Unitarios: 415 PASS en 40 archivos, incluida la delegación del aviso histórico
  para replay. Comprobaciones HTTP productivas con proveedor simulado sólo en
  unitarios, sin eludir Turnstile en hosting.
- Lint y typecheck PASS. npm run build PASS con configuración de conexión vacía
  después de requerir ejecución fuera del sandbox de Windows.
- Empaquetado Linux production PASS, SSR y middleware Edge, 1 min 54,5 s; copia
  sintética 545e17c8-116d-485e-9a0c-edad9a2a4c92, sin credenciales ni deploy.
- Formato, integridad de las 21 migraciones previas y git diff --check PASS.
- npm audit --omit=dev: cero vulnerabilidades, ejecución nueva. No se cambiaron
  dependencias ni package-lock.
- Lote de 36 archivos revisados; detector de patrones/alta entropía: 18 hallazgos
  clasificados como contacto público autorizado, fixtures example.test, conexiones
  efímeras generadas, alfabeto base32 y URL oficial. Ningún secreto real o probable.
  El inventario con hashes y clasificación se conserva privado; se vuelve a sellar
  tras el formato final y antes de preparar Git.

El primer ensayo corrigió el inventario de capacidades por la nueva lectura del
gate. Otro ensayo usó emisión de intento como si tomara la raíz de reservas; su
espera provenía de una FK. Se corrigió la prueba para usar public_create real,
sin cambiar esa función histórica. El primer empaquetado productivo falló por una
clave pública sintética ausente; se completó el fixture y se volvió a ejecutar.
No se reutilizan esos fallos como PASS.

Los fixtures públicos ahora declaran su habilitación explícitamente, en vez de
depender del default anterior. No se cambian fixtures administrativos innecesarios.
Los contenedores, volúmenes y redes de las regresiones se retiraron al finalizar.

## 5. Respaldo externo y recuperación

Se obtuvo una copia de sólo lectura de staging; se cifró AES-256-GCM con nonce nuevo,
AAD de proyecto/fecha/hash y clave de recuperación separada. Round-trip y rechazo
de clave incorrecta PASS. No se subió la clave de recuperación.

La primera subida fue rechazada por la revisión automática. Después de verificar
la cuenta receptora, el usuario autorizó exactamente el archivo y la carpeta. Se
subió el cifrado, se comprobó acceso únicamente del propietario y se descargó.
SHA-256 remoto y descargado coinciden con el archivo original. Recibos y referencias
privadas en .private/production-preparation, fuera de Git.

La descarga se descifró en memoria y se restauró en PostgreSQL 17.12 sin red. El
ensayo inicial detectó el esquema public preexistente y dependencias de extensiones
omitidas por el dump por esquema. Se prepararon las extensiones requeridas y se
retiró sólo la creación duplicada de su esquema del listado de restauración;
no se omitieron tablas o datos. Propietarios y ACL del archivo restaurados.

Coincidieron las filas de diez tablas críticas: 6 usuarios, 4 factores MFA,
3 negocios, 6 membresías, 5 clientes, 4 turnos, 10 eventos, 31 auditorías,
3 capacidades y 21 migraciones. Se comprobaron RLS y denegación de SELECT privado
de app_server/authenticated. El contenedor se retiró; ninguna restauración remota.

Alcance: restauración de base de datos, no del servicio Auth/JWT/SMTP ni objetos
Storage o secretos externos. Roles con LOGIN necesitan credenciales reprovisionadas.
La custodia externa del keyring productivo y de la recuperación sigue pendiente,
porque esas claves productivas todavía no se generaron ni configuraron. No hay
scheduler o copias diarias automáticas instalados.

Se siguieron las precauciones de extensiones y configuración externa de la
[guía oficial de restauración](https://supabase.com/docs/guides/self-hosting/restore-from-platform).
No se afirma que recuperar sólo el dump reconstruya toda la plataforma.

## 6. Pendientes que bloquean apertura real

1. Contraseña privada de la base nueva, CA/TLS y conexión restringida app_server;
   aplicar las 22 migraciones conservando sus versiones, sin reset o importación
   de fixtures de staging. Auditar grants, RLS y advisors del destino.
2. Conectar exclusivamente la rama de lanzamiento al sitio nuevo, verificar
   privacidad y ramas/forks antes de cargar sus secretos propios. No publicar main.
3. Preparar custodia productiva y variables, Turnstile del hostname nuevo y correo
   SMTP del personal; comprobar invitación, alta, MFA y recuperación reales.
4. Completar revisión del aviso y retención, identidad del negocio y carga explícita
   de profesionales/servicios/horarios reales. No convertir fixtures en clientes.
5. Cerrar la cancelación alojada y la matriz de replay/respuesta perdida/carreras,
   con ventana acotada y cierre independiente de un CAPTCHA manual.
6. Medir cuotas, preparar contingencia y aprobar la apertura del piloto tras verificar
   el candidato final. Hasta entonces no habilitar gate ni captar datos reales.

El usuario delegó actuar con lo necesario dentro de los parámetros gratuitos. Se
adoptan para revisión manual los plazos propuestos en PUBLIC_PRIVACY_NOTICE_DRAFT.md,
sin programar purgas ni afirmar cumplimiento legal integral por esa delegación.

Referencia operativa: [checklist Supabase de producción](https://supabase.com/docs/guides/deployment/going-into-prod).
No se modificó Google Apps Script, cuentas/MFA existentes o integraciones ajenas.

## 7. Archivos del lote

- Configuración: .env.example, AGENTS.md, netlify.toml y next.config.ts.
- Documentación: CHANGELOG.md, NETLIFY_ACCOUNT_SETUP_REPORT.md,
  PRODUCTION_READINESS_REPORT.md, PUBLIC_PRIVACY_NOTICE_DRAFT.md,
  PRODUCTION_PREPARATION_IMPLEMENTATION_REPORT.md y PRODUCTION_TARGET.json.
- Runtime: src/lib/http/if-match.ts, netlify-deployment.ts y
  src/modules/public-booking/config.ts, http.ts, repository.ts.
- UI: src/app/b/[slug]/page.tsx, b/[slug]/r/[id]/page.tsx y
  src/components/public-booking/reserve.tsx, manage.tsx.
- Verificación: scripts/netlify-build-guard.mjs, test-netlify-build-isolated.mjs,
  test-s2-security-isolated.mjs; scripts/lib/production-gate-concurrency.mjs,
  public-booking-fixture.mjs y public-catalog-browser.mjs.
- SQL: migración 20261208235418_production_public_gate.sql; tests production_gate,
  private_reviews, public_booking, public_catalog, s2_security_fixes y tenancy.
- Unitarios: netlify-build.test.ts, production-booking.test.ts,
  production-http.test.ts y public-repository-binding.test.ts.

Los operadores privados de provisión, cifrado, descarga y restauración permanecen
ignorados en .private; no se publican backups, sesiones, credenciales o recibos privados.
