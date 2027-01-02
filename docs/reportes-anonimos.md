# Reporte anónimo por distrito

**Estado: encendido solo como prueba en staging. En producción está apagado:** la app no muestra la opción, no envía nada y la dirección `api/reportes` responde «no encontrado».

## Qué envía

La persona marca que acepta, toca «Enviar reporte anónimo» y se manda solo: código del distrito (elegido de una lista), semana epidemiológica, rango de edad, día de enfermedad y si anotó un signo de alarma. Sin nombre, DNI, teléfono ni ubicación. No hay ningún campo de texto libre.

## Qué se guarda y quién lo ve

Una base D1 de Cloudflare guarda una fila por envío: departamento, distrito, semana, rango de edad, día y alarma. El reporte no lleva la dirección de internet ni la hora exacta, aunque Cloudflare ve la dirección al recibir el envío, como en cualquier página.

Para frenar envíos repetidos hay una tabla aparte (`frenos`) con una marca de la conexión: un resumen (SHA-256) de la dirección revuelta con un número al azar del día y, si existe, la clave secreta. No se puede unir con un reporte. Sirve solo ese día y las marcas viejas se borran cuando llega el siguiente envío. Quien tenga acceso a la base el mismo día podría adivinar una dirección probando muchas; con la clave secreta puesta, además necesitaría la clave.

`reportes.html` muestra el conteo por semana y distrito y, debajo, cuántos hay de cada rango de edad y de cada día de enfermedad. No son casos confirmados ni reemplazan la vigilancia oficial.

Un botón pinta en un mapa los distritos de la semana más reciente: más fuerte el color, más reportes. El mapa solo se carga al tocarlo y pide las imágenes a OpenStreetMap. Si hay demasiados grupos para una sola respuesta (más de 500), la página avisa que los resultados son parciales.

- **En la prueba:** se ve sin clave y desde 1 reporte. Cualquiera con la dirección de staging puede enviar y ver.
- **De verdad:** pide una clave y los grupos con menos de 5 reportes no aparecen. La edad o el día de un grupo solo se muestran si cada valor presente tiene 5 o más, y las alarmas, si restando del total no se puede señalar a nadie.

## Falta antes de encenderlo de verdad

- Que un abogado revise [el borrador de consentimiento y la nota sobre la Ley 29733](consentimiento-y-ley-29733.md) y decidir quién responde por los datos.
- Crear la clave real del verificador de personas (Turnstile de Cloudflare): en Cloudflare → Turnstile → Add widget, con el dominio de producción. La clave del sitio va en `VERIFICADOR_REAL` (`public/reporte.js`) y la secreta, como secreto `TURNSTILE_SECRETO` del proyecto `vigia-dengue`. En la prueba ya funciona con las claves de ejemplo de Cloudflare, que dejan pasar a cualquiera. El servidor de producción no recibe reportes sin la clave secreta.
- Acordar con la red de salud o la DIRESA quién lo lee y para qué.
- La lista de distritos viene de los límites del IGN y puede no incluir los creados después de 2020.

## Frenos que ya tiene

- Un reporte por paciente y por semana en cada celular (se puede saltar borrando los datos de la app).
- Hasta 20 envíos aceptados por conexión al día. Varias personas pueden compartir una conexión (redes móviles, una posta), por eso no es más bajo.
- No se aceptan envíos hechos desde otra página web. Un programa puede saltarse esta revisión.
- Solo se aceptan los campos conocidos, con distritos de la lista oficial.
- Un campo oculto que una persona no ve. Si llega lleno, el envío lo hizo un programa: se responde como si nada y no se guarda.

## Cómo está armada la prueba

- Base D1 `vigia-dengue-reportes-staging`, conectada como `DB` en el `wrangler.toml` de la rama `staging`, con `REPORTES_ANONIMOS` y `REPORTES_PRUEBA` en `on`.
- La app muestra la opción solo en la dirección de staging (`public/reporte.js`), y el servidor solo abre el resumen sin clave ahí.
- **Ese bloque de `wrangler.toml` no debe pasar a `main`.** Si pasa, las pruebas detienen la publicación de producción.

## Cómo encenderlo de verdad

Está preparado pero apagado. No se creó la base de producción ni se puso ninguna clave.

1. Tener lo de la sección «Falta antes de encenderlo de verdad».
2. Crear otra base D1, distinta de la de prueba. Se crea cuando se decida.
3. Poner en el proyecto de producción (`vigia-dengue`) el secreto `REPORTES_CLAVE`, de 16 caracteres o más, desde el panel de Cloudflare. La pone quien responde por los datos; no va en el repo ni en el chat.
4. En `public/reporte.js`: `PRODUCCION = true` y el nombre en `RESPONSABLE`. Correr `node herramientas/version.js` y ajustar la prueba que hoy exige que esté apagado fuera de staging.
5. En el `wrangler.toml` de `main`, reemplazar el bloque de prueba por este:

```toml
[vars]
REPORTES_ANONIMOS = "on"

[[d1_databases]]
binding = "DB"
database_name = "vigia-dengue-reportes"
database_id = "EL_ID_DE_LA_BASE_NUEVA"
```

Las pruebas detienen la publicación de producción si `main` lleva el bloque de prueba, o si el servidor y la app no están los dos encendidos o los dos apagados.
