# Validación del movimiento manual de Kardex

El formulario permite registrar ingreso o salida por cantidad. Calcula el saldo resultante y envía el saldo esperado para detectar cambios concurrentes. El backend actualiza Stock y Kardex en la misma transacción y conserva el historial, la unidad del producto y la clave de idempotencia.

## Verificación realizada

- Backend: 12 pruebas aprobadas entre movimiento manual y disponibilidad con reservas. Incluyen ingreso, salida, saldo concurrente, precisión histórica y rechazo de cantidades con decimales excedentes.
- Frontend: 6 pruebas aprobadas del componente. Incluyen cálculo decimal exacto, reservas, respuestas atrasadas, bloqueo durante envío e idempotencia de reintentos.
- Compilación Angular mediante el servidor de desarrollo: correcta.
- Navegador con API simulada: ingreso y salida registrados, salida insuficiente bloqueada y selección mediante teclado.
- Diseño: 16 combinaciones de temas claro/oscuro con anchos 320, 375, 390, 768, 1024, 1280, 1440 y 1920; alturas reducidas de 568/600. Sin desbordamiento horizontal y con acción alcanzable.

La comprobación reproducible del navegador está en `scripts/verify-manual-kardex-movement.cjs`. Requiere el frontend local en el puerto 43917; intercepta las solicitudes de API y bloquea conexiones externas y WebSocket. Las capturas y el resultado se guardan en `tmp/manual-kardex-ui-audit/`.

No se ejecutaron migraciones ni escrituras sobre una base de datos real. No se verificó zoom nativo al 200% ni contraste mediante medición automática. La suite general de frontend mantiene errores de tipos ajenos a este cambio en `transfer-review-trace.component.spec.ts`; las seis pruebas del componente se ejecutaron con una configuración temporal aislada, retirada después de la validación.
