# Reporte anónimo por distrito

**Estado: apagado.** La app no muestra la opción, no envía nada y la dirección `api/reportes` responde «no encontrado».

## Qué haría encendido

La persona toca «Enviar reporte anónimo» y se manda solo: departamento, distrito, semana epidemiológica, rango de edad, día de enfermedad y si anotó un signo de alarma. Sin nombre, DNI, teléfono ni ubicación. La app no guarda la dirección de internet con el reporte, aunque Cloudflare la ve al recibirlo, como en cualquier página.

`reportes.html` muestra, con una clave, el conteo por semana y distrito. Los grupos con menos de 5 reportes no aparecen. No son casos confirmados ni reemplazan la vigilancia oficial.

## Falta antes de encenderlo

- Protección contra envíos falsos o repetidos (límite por minuto en Cloudflare o un verificador de personas). Hoy cualquiera podría inflar un distrito.
- Lista oficial de distritos (UBIGEO) en lugar de texto libre.
- Revisión de la Ley 29733 (datos de salud), texto de consentimiento y responsable de los datos.
- Acordar con la red de salud o la DIRESA quién lo lee y para qué.

## Cómo encenderlo

1. Crear una base D1 en Cloudflare y conectarla al proyecto Pages con el nombre `DB` (en `wrangler.toml`).
2. Poner en el proyecto la variable `REPORTES_ANONIMOS` = `on` y el secreto `REPORTES_CLAVE` (16 caracteres o más).
3. Cambiar `ACTIVO` a `true` en `public/reporte.js`, subir `VERSION` en `public/sw.js` y desplegar.

Probar primero en staging, con datos inventados.
