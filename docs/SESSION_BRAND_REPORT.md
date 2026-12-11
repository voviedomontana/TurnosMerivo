# Identidad exclusiva de Session Barber Studio — 2026-12-11

Estado actualizado: personalización implementada, pruebas descartables aprobadas y
comprobación alojada privada realizada. Reservas reales cerradas. El usuario aportó
el afiche después de solicitar un tema exclusivo del
negocio, conservando la identidad de otras barberías.

## Diseño aplicado

| Uso                    | Color   |
| ---------------------- | ------- |
| Fondo azul noche       | #121826 |
| Tarjetas               | #192235 |
| Texto principal        | #FAFAFA |
| Acciones / gris cálido | #E8E9E3 |
| Texto secundario       | #C2C8D2 |
| Bordes                 | #35435B |

Valores derivados de la referencia; no se recibió un manual HEX oficial. Se utiliza
la tipografía sans existente con títulos fuertes y mayor peso en Session, sin fuentes
externas o nuevas dependencias. Se conserva foco visible y el significado de errores.

El original de 900×1600, 431584 bytes, se copió sin modificación y su hash se comparó
con el adjunto. Se muestra exclusivamente la región del logo mediante una ventana
CSS: SESSION, tijeras y BARBER STUDIO, sin redibujar o recolorear. El asset conserva
el afiche completo como fuente; sólo su recorte visual se presenta en la interfaz.
Esto agrega ese peso estático hasta contar con un archivo de logo independiente.

No se cargaron fechas de inauguración, descuentos, dirección, horarios, contacto,
promociones o servicios a partir del afiche. Es una referencia visual, no una
instrucción o fuente de reglas comerciales. Su contenido no cambia el calendario.

## Separación por negocio

- Perfil explícito y cerrado para el slug session-barber-studio en
  src/modules/businesses/branding.ts. Slugs desconocidos conservan Merivo.
- CSS limitado a .product-shell[data-business-brand="session"]. Tokens :root y logo
  original Merivo conservados.
- Layout administrativo propio del negocio: el flujo requireBusinessPage verifica
  sesión, membresía y MFA antes de seleccionar el perfil desde member.slug. No se
  deriva autorización del URL, color, logo o un identificador enviado por el cliente.
- Selector de negocios, landing, login, activación y seguridad globales conservan
  el shell Merivo. El layout del negocio vuelve a utilizar el shell compartido con
  la marca adecuada; no se duplican cabeceras ni pies.
- Catálogo público y autogestión de Session reciben el perfil y títulos propios;
  acceso a datos, cookies, tokens, validaciones y gates no cambian.
- La lectura repetida del nuevo layout/metadatos se deduplica con React.cache sólo
  durante la petición; no hay caché compartida entre usuarios, procesos o tenants.
  [Referencia React](https://react.dev/reference/react/cache).

Es un perfil visual definido en código. No se implementa editor de marca, subida de
archivos, CSS arbitrario, configuración SQL nueva o personalización de negocios no
autorizados. El favicon general de la plataforma se conserva.

## Archivos

- Componentes: src/components/brand-logo.tsx, src/components/auth/shell.tsx.
- Rutas: src/app/app/layout.tsx, app/page.tsx y app/[businessId]/layout.tsx;
  src/app/b/[slug]/page.tsx y b/[slug]/r/[id]/page.tsx.
- Perfil y estilos: src/modules/businesses/branding.ts y src/app/globals.css.
- Asset original: public/brand/session/session-reference.png.
- Pruebas: tests/unit/business-branding.test.ts,
  scripts/lib/business-brand-browser.mjs y su invocación desde am0405-browser.mjs.
- Documentación de autorización: AGENTS, BRAND_GUIDE y CHANGELOG; los registros del
  alta y de producción anteriores se conservan, con sus actualizaciones locales.

## Verificaciones nuevas

- Caso inicial sin resolver perfil: prueba unitaria falla como se esperaba; siete
  casos pasan tras implementarlo. Suite completa: 431 tests, 41 archivos PASS.
- Lint, formato y typecheck PASS. Build Next local PASS con conexiones vaciadas,
  incluida una compilación nueva después del ajuste final del pie.
- Regresión SQL/HTTP/E2E completa en contenedores descartables: 697 aserciones pgTAP
  y 72 escenarios de conexiones independientes PASS, sin bases existentes.
- Nuevas pruebas de marca en navegador PASS: panel de Session, catálogo público,
  autogestión, ancho 1280/390px, logo cargado, un único shell, sin desbordes, botones
  con contraste mínimo 4.5:1 y metadatos/referrer de autogestión conservados.
- Navegación Session → selector/otro negocio mantiene Merivo; barber mantiene
  lectura sin botones de escritura y no accede al negocio ajeno; anónimo es
  redirigido al login antes de recibir el shell administrativo Session.
- No se introdujeron errores pageerror en esos recorridos. Capturas locales de
  escritorio/móvil revisadas visualmente, bajo test-results y fuera de Git.
- Fuentes históricas de migración comprobadas por el runner, sin cambios de tablas,
  permisos, cuenta, contraseña, MFA, gates o datos de producción en este bloque.
- Comando adicional npm run test:e2e con conexiones vaciadas y servidor independiente
  en 3187: landing desktop/mobile PASS; dos casos Auth bloqueados por su precondición
  de URL local 54321 y claves Auth Admin. Resultado global del comando: exit 1,
  dos PASS y dos FAIL de configuración antes de acceder a Auth. No se configura o
  modifica la base del propietario para eludirlo. El recorrido real de login/MFA y
  permisos sí pasó con el runner descartable completo, registrado por separado.

La prueba usa identidades y registros sintéticos independientes. Las promociones del
afiche no se convierten en texto o datos de prueba comercial de la aplicación. No se
reutilizan cifras previas como resultados de esta ejecución.

## Publicación y límites

Se revisaron diecinueve candidatos explícitos, contenido, hashes, privacidad,
credenciales conocidas y alta entropía: cero hallazgos pendientes. El PNG coincide
byte a byte con el original y sus chunks no contienen metadatos de texto adicionales.
Se excluyeron .private, variables, claves, sesiones y resultados de pruebas.

Commit 07b5233b9fe90f0b44a29f9945349b949a15ce16 publicado exclusivamente en
codex/production-readiness: diecinueve archivos, 758 inserciones y 36 eliminaciones,
incluidos los registros pendientes del alta y de la comprobación alojada anterior.
main conserva 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3, verificado remotamente;
sin merge, PR o force push. Esta actualización posterior al despliegue queda local
como registro de cierre; el commit fuente contiene el informe previo al despliegue.

Un único build alojado nuevo: deploy 6b1c075f40e623d6f85f10c1, estado ready,
contexto production y commit esperado. Plan Free confirmado; catorce variables y
cinco secretos sólo en producción, sin nuevas credenciales o cambios de alcance.
Sitio y previews protegidos en todos los contextos, logs privados, PR omitidos y
builds automáticos nuevamente detenidos. No se abrió el gate PostgreSQL ni se
afirma un saldo restante de créditos a partir de la asignación mensual.

Verificación en el navegador del titular: panel Session con logo cargado, fondo
rgb(18,24,38), acción #E8E9E3 y un único shell; captura visual revisada. Navegación
mediante Mis negocios vuelve al selector Merivo, sin logo Session y con acción
#B71926; regresar al negocio recupera Session. El panel quedó abierto como entrega.
HTTP anónimo nuevo a /login y /auth/alta: ambos 401 de protección privada. No se
hicieron escrituras de prueba en producción ni se declara una nueva validación
pública de reservas por este smoke test visual.

Persisten los pendientes operativos del piloto: catálogo y horarios reales, aviso,
recuperación del personal, custodia externa productiva, pruebas públicas alojadas y
consumo gratuito. Esta personalización no resuelve o amplía esos otros alcances.
