# Alcance visual congelado — RECUMET ERP

**Propósito:** fijar qué apariencia y comportamiento visual se conservan durante la unificación del frontend. Esta línea base evita que normalizar colores, componentes o grids cambie sin querer la jerarquía de información y los flujos operativos.

**Estado:** especificación preparada; capturas de módulos pendientes. El control del navegador bloqueó el acceso al Firefox abierto, así que no se registran capturas como si hubieran sido tomadas. Las imágenes `shared-*.png` de `design-system/` son fixtures de componentes compartidos, no referencias de pantallas completas por módulo.

## Apariencia que se conserva

| Elemento | Línea base acordada |
|---|---|
| Identidad | RECUMET verde, superficies claras y navegación oscura; se conserva la identidad existente, sin rediseñar la marca ni la estructura de páginas. |
| Color principal | `#00B875`, tomado de `src/assets/scss/design-system/form-tokens.css`. Los estados usan los tokens semánticos existentes. |
| Colores semánticos | Información azul `#3B82F6`, advertencia ámbar `#F59E0B`, peligro rojo `#EF4444`; usar fondos suaves del tema y no introducir tonos alternativos por módulo. |
| Neutros y tema oscuro | Texto y superficies se resuelven por tokens claro/oscuro. Sidebar `#0B1528`; no restablecer los fondos azul gris heredados de Skote. |
| Tipografía | Inter como familia visual base; conservar legibilidad y jerarquía de títulos, etiquetas, texto y metadatos. No cambiar la densidad global como parte de la unificación de color. |
| Densidad ERP | Formularios y tablas siguen compactos para el trabajo diario. Se conservan alturas y separaciones existentes mientras no se apruebe una revisión específica de densidad. |
| Botones y estados | Primario RECUMET; secundario neutro; información, advertencia y peligro reservados a su significado. Mantener estados hover, activo, deshabilitado y foco visible. |
| Encabezados | Mantener encabezados claros y consistentes en páginas, diálogos y tablas. En tablas, texto de encabezado usa el token `--color-table-header-text`. |
| Navegación | Conservar sidebar, topbar, colapso y navegación móvil existentes; solo normalizar sus colores desde tokens. |
| Maquetación | No mover campos, acciones, columnas ni jerarquía funcional durante esta fase. Mantener los grids actuales; en móvil preservar acceso a datos y acciones, con scroll local cuando corresponda. |
| Componentes | No reemplazar Bootstrap, PrimeNG o Tailwind en este paso. Solo definir la línea visual que deberán respetar. |

## Resoluciones de referencia

Se usarán los anchos ya cubiertos por la matriz responsiva del proyecto y tres tamaños con altura definida para comparar capturas:

| Clase | Viewport de captura | Comprobación adicional |
|---|---:|---|
| Escritorio | **1366 × 768 px** | Revisar también 1024 px de ancho para el cambio de layout intermedio. |
| Tablet | **768 × 1024 px** | Revisar sidebar, columnas de formularios y acciones de tabla. |
| Móvil | **390 × 844 px** | Verificar además anchos mínimos de 360 y 320 px para desbordamiento y accesibilidad. |

Capturar las pantallas en tema claro. La validación del tema oscuro se hará en las tres pantallas comunes —Dashboard, Compras y Caja— y en cualquier módulo cuya vista use colores locales distintos. El tema y el viewport deben anotarse junto a cada imagen.

## Pantalla representativa por módulo

La columna **Referencia** identifica la ruta que se usará para capturar y comparar. Las rutas salen de `application-navigation.constants.ts` y los módulos de enrutamiento. El nombre de archivo propuesto sigue `references/<modulo>-<viewport>-<tema>.png`.

| Módulo / área | Pantalla de referencia | Evidencia objetivo | Estado |
|---|---|---|---|
| Autenticación | `/auth/login` — Inicio de sesión | `references/auth-1366x768-light.png`, y análogas tablet/móvil | Pendiente de captura |
| Dashboard | `/dashboard/home` — Dashboard | `references/dashboard-*.png` | Pendiente de captura |
| Proveedores / comercial | `/inputs/providers` — Gestión de proveedores | `references/proveedores-*.png` | Pendiente de captura |
| Compras | `/inputs/input-small` — Realizar compras | `references/compras-*.png` | Pendiente de captura |
| Clasificados | `/classifieds/classified` — Realizar clasificados | `references/clasificados-*.png` | Pendiente de captura |
| Recepciones | `/transfers/query-receptions` — Consultar recepciones | `references/recepciones-*.png` | Pendiente de captura |
| Conciliaciones | `/transfers/reconciliations` — Conciliaciones | `references/conciliaciones-*.png` | Pendiente de captura |
| Balanza camionera | `/scale/truck-scale/query` — Consultar pesajes | `references/balanza-camionera-*.png` | Pendiente de captura |
| Ventas | `/outputs/output` — Realizar ventas | `references/ventas-*.png` | Pendiente de captura |
| Traslados | `/transfers/transfer` — Realizar traslado | `references/traslados-*.png` | Pendiente de captura |
| Caja | `/caja/adm-caja` — Entrada/dashboard de caja | `references/caja-*.png` | Pendiente de captura |
| Gastos | `/caja/expenses` — Gestión de gastos | `references/gastos-*.png` | Pendiente de captura |
| Personal | `/caja/personal` — Gestión de personal | `references/personal-*.png` | Pendiente de captura |
| Cuentas | `/accounts/accounts-payable` — Cuentas por pagar | `references/cuentas-*.png` | Pendiente de captura |
| Inventario / productos | `/inventories/products` — Productos | `references/productos-*.png` | Pendiente de captura |
| Kardex físico | `/inventories/kardex-fisico/all` — Todos los productos | `references/kardex-fisico-*.png` | Pendiente de captura |
| Administración | `/managements/users` — Usuarios | `references/administracion-*.png` | Pendiente de captura |
| Reportes | `/reports` — Reportes | `references/reportes-*.png` | Pendiente de captura |
| Notificaciones | `/notifications` — Historial de notificaciones | `references/notificaciones-*.png` | Pendiente de captura |
| Perfil | `/profile` — Mi perfil | `references/perfil-*.png` | Pendiente de captura |
| Balanza display | `/scale-display` — Pantalla de peso | `references/scale-display-*.png` | Pendiente de captura |
| Activos | Ruta bajo `/assets/...` | No hay ruta hija declarada en `assets-routing.module.ts` actualmente; definir una ruta funcional antes de capturar. | Bloqueado por ruta |

`*` representa los viewports de escritorio, tablet y móvil definidos arriba. La referencia debe mostrar contenido representativo, sin datos personales o financieros reales; usar datos de prueba.

## Reglas para aceptar una captura como línea base

1. Abrir la ruta con un usuario de prueba que tenga permiso para ese módulo.
2. Usar el mismo estado inicial, datos de prueba y tema en cada captura comparable.
3. Capturar la página completa visible, con sidebar/topbar y contenido principal. Si una tabla o modal es el patrón central del módulo, agregar una segunda captura del componente abierto.
4. Nombrar la captura por módulo, dimensiones y tema; guardar fecha y versión/commit en el registro de evidencia.
5. Antes de aprobar cualquier cambio posterior, comparar la nueva captura con la línea base y clasificar la diferencia como intencional o regresión.

## Fuera de alcance de esta fase

- Reubicar campos, botones, tarjetas o columnas.
- Cambiar el flujo funcional o los permisos de un módulo.
- Reemplazar Bootstrap, PrimeNG o Tailwind.
- Modificar cálculos, etiquetas funcionales o contenido de datos.
- Ajustar densidad, tamaños o navegación salvo que una captura revele una regresión reproducible.

## Registro de aprobación

| Responsable | Fecha | Referencias completas | Observaciones |
|---|---|---|---|
| Pendiente | Pendiente | 0 de 22 módulos capturados | Las capturas de módulos requieren sesión de la aplicación y control autorizado del navegador. |

## Relación con auditorías existentes

- `docs/quality/responsive-audit-matrix.md` contiene la matriz automática previa de rutas y anchos; no sustituye las capturas visuales de esta línea base.
- `docs/quality/responsive-manual-audit.md` define revisión manual de scroll, teclado y zoom.
- `docs/quality/design-system/shared-*.png` documenta fixtures de componentes compartidos, no pantallas funcionales completas.
