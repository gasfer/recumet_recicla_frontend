# Módulos y permisos del perfil

- Administrador: muestra el catálogo central de módulos con las acciones del acceso por rol, aunque no tenga asignaciones individuales. No modifica ni persiste permisos.
- Otros roles: muestra asignaciones con estado distinto de inactivo y al menos una acción habilitada. Conserva las acciones parciales; módulos desconocidos se incluyen en Otros módulos.
- Contador y búsqueda reactivos por nombre de módulo o sección. Caja Mayor, alias de Caja Chica, lista de proveedores, mermas y Kardex manual se agrupan explícitamente.
- API de perfil y actualización de contacto conservan `assign_permission.status`, necesario para distinguir permisos inactivos.
- Tablas de solo lectura, encabezados de fila/columna, etiquetas accesibles para permitido/no permitido y desplazamiento interno con teclado.

## Verificación

- `npx ngc --noEmit -p tsconfig.app.json`: correcto, incluidas las plantillas Angular.
- `node --test app/tests/user-profile.test.js` en backend: cuatro pruebas aprobadas, incluida la conservación de status al consultar y actualizar el perfil.
- `node scripts/verify-profile-permissions.mjs`: administrador sin asignaciones (63 módulos del catálogo), permisos parciales, inactivos, desconocidos, búsqueda y estado vacío; cero errores JavaScript.
- 32 combinaciones de light/dark, anchos 320, 375, 390, 768, 1024, 1280, 1440 y 1920, y alturas 568/600 sin desbordamiento horizontal del documento. Capturas de escritorio claro/oscuro; revisión de la captura oscura y del ajuste móvil durante la corrección.
- Harness con componente y plantilla reales y datos simulados; no se verificó contra una sesión de producción. Bootstrap y Tailwind existentes se conservan.
