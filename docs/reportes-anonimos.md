# Reporte anónimo por distrito

**Estado: encendido solo como prueba en staging. En producción está apagado:** la app no muestra la opción, no envía nada y la dirección `api/reportes` responde «no encontrado».

## Qué envía

La persona toca «Enviar reporte anónimo» y se manda solo: código del distrito (elegido de una lista), semana epidemiológica, rango de edad, día de enfermedad y si anotó un signo de alarma. Sin nombre, DNI, teléfono ni ubicación. No hay ningún campo de texto libre.

## Qué se guarda y quién lo ve

Una base D1 de Cloudflare guarda una fila por envío: departamento, distrito, semana, rango de edad, día y alarma. No guarda la dirección de internet ni la hora exacta, aunque Cloudflare ve la dirección al recibir el envío, como en cualquier página.

`reportes.html` muestra el conteo por semana y distrito (la edad y el día se guardan, pero todavía no se muestran). No son casos confirmados ni reemplazan la vigilancia oficial.

- **En la prueba:** se ve sin clave y desde 1 reporte. Cualquiera con la dirección de staging puede enviar y ver.
- **De verdad:** pide una clave y los grupos con menos de 5 reportes no aparecen.

## Falta antes de encenderlo de verdad

- Protección contra envíos falsos o repetidos (límite por minuto en Cloudflare o un verificador de personas). Hoy cualquiera podría inflar un distrito.
- Revisión de la Ley 29733 (datos de salud), texto de consentimiento y responsable de los datos.
- Acordar con la red de salud o la DIRESA quién lo lee y para qué.
- La lista de distritos viene de los límites del IGN y puede no incluir los creados después de 2020.

## Cómo está armada la prueba

- Base D1 `vigia-dengue-reportes-staging`, conectada como `DB` en el `wrangler.toml` de la rama `staging`, con `REPORTES_ANONIMOS` y `REPORTES_PRUEBA` en `on`.
- La app muestra la opción solo en la dirección de staging (`public/reporte.js`), y el servidor solo abre el resumen sin clave ahí.
- **Ese bloque de `wrangler.toml` no debe pasar a `main`.** Si pasa, las pruebas detienen la publicación de producción.

## Cómo encenderlo de verdad

1. Crear otra base D1, distinta de la de prueba, y conectarla como `DB` en el `wrangler.toml` de `main`, con `REPORTES_ANONIMOS` = `on` y sin `REPORTES_PRUEBA`.
2. Poner en el proyecto de producción el secreto `REPORTES_CLAVE` (16 caracteres o más), desde el panel de Cloudflare.
3. Agregar la dirección de producción a `ACTIVO` en `public/reporte.js`, correr `node herramientas/version.js` y ajustar las pruebas que hoy exigen que esté apagado.
