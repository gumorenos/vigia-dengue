# Vigía Dengue

App web para seguir en casa a un paciente con dengue, basada en una cartilla de seguimiento en papel. Pensada para celular, instalable y usable sin internet.

**Sin validación médica.** No diagnostica ni reemplaza al médico, y varias reglas siguen pendientes de revisión. Con un signo de alarma, hay que acudir a un establecimiento de salud o llamar al 106. La app lo dice en la primera pantalla, en las secciones principales y en las pantallas de alarma; ese aviso no se quita mientras falte la validación.

Letra: Archivo, licencia OFL ([public/fuentes/OFL.txt](public/fuentes/OFL.txt)). Dibujos de las preguntas: [Healthicons](https://healthicons.org), dominio público (CC0); la cara con espirales y el copo de nieve se dibujaron para esta app. Voz de «Escuchar»: Alex, del modelo Kokoro-82M (hexgrad), licencia Apache 2.0, generada con [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).

## Qué hace

Fase 0 (prototipo):

- Ficha, registro diario del día 1 al 10, análisis y flujo urinario calculado (mL ÷ (kg × horas), sin calificarlo).
- Revisión guiada de los signos de alarma y botón directo "Tengo un signo de alarma".
- Gráficos, vista para el médico y datos de ejemplo.

Fase 1:

- Instalable y sin internet (manifiesto y service worker).
- Avisos a las horas que la persona elige: en el calendario del celular (archivo `.ics` o Google Calendar) o con notificaciones que llegan con la app cerrada (ver [Avisos](#avisos)). No hay recordatorios por SMS ni WhatsApp.
- Contador de líquidos; la meta solo la pone el médico, la app no propone ninguna.
- Avisos sobre metamizol y sobre 6 horas sin orina anotada.
- Varios pacientes para quien cuida.
- Enviar o compartir el resumen (WhatsApp) y copiarlo.
- Cartilla de una hoja A4 para imprimir o guardar en PDF.
- Copia de seguridad, restauración (suma, no borra) y hoja de cálculo CSV.

Fase 2 (necesita el servidor de pruebas):

- Panel del médico (`/medico`), con los pacientes ordenados por gravedad e historial.
- El médico registra al paciente y le muestra un código QR; el paciente acepta compartir y puede retirarlo, lo que borra sus datos del consultorio.
- Centros de salud cercanos, SAMU 106, Línea 113 y material educativo.
- Preguntas de leptospirosis y anotación dictando o escribiendo en una frase.

Fase 3:

- Prueba del torniquete en el panel, con cronómetro.
- Descarga de los datos de un paciente para la historia clínica (formato provisional, sin conexión con ningún sistema).
- La app del paciente también en inglés. El resumen para el médico, la hoja impresa, los recordatorios y el panel quedan en español.

La revisión regulatoria, el piloto formal y la integración real con un sistema de historia clínica no son código: ver [docs/pendientes.md](docs/pendientes.md).

Los datos se guardan en el navegador (`localStorage`). Salen del celular solo si la persona los envía, comparte, imprime, copia o acepta compartirlos con su médico.

## Avisos

Las notificaciones las envía un Worker de Cloudflare aparte, gratis (`avisos/`, `vigia-dengue-avisos`), que revisa cada minuto a quién le toca.

- Guarda solo la dirección de envío que da el navegador, las horas (en UTC) y hasta cuándo. Ni nombre ni datos de salud.
- El envío va vacío; el texto, igual para todos, lo pone la app en el celular.
- Se borra al apagarlas, al borrar todos los datos, al terminar los días o cuando el navegador da la dirección de baja.
- La clave con la que firma (VAPID) la crea el propio Worker y queda en su base D1. No hay secretos que poner ni claves en el repo.
- En iPhone necesita iOS 16.4 o más nuevo y la app en la pantalla de inicio.
- Envía hasta 45 por minuto (límite del plan gratis): con muchos celulares a la misma hora, algunos avisos llegan minutos tarde y, pasados 30 minutos, se saltan.
- Frena abusos por conexión (60 pedidos y 2 celulares nuevos por minuto) sin guardar la dirección de internet: la cuenta la lleva Cloudflare en memoria.

Para publicarlo: `npx wrangler d1 create vigia-dengue-avisos`, poner el id en `avisos/wrangler.toml`, y los dos comandos que están al inicio de ese archivo.

## Usarlo

No hay nada que compilar ni instalar. La app está en `public/`:

```bash
python3 -m http.server 8000 --directory public
```

Abre <http://localhost:8000>. El uso sin internet y la instalación solo funcionan desde `localhost` o una dirección `https`.

## Panel del médico (servidor de pruebas)

Necesita Node 20 o posterior, sin dependencias:

```bash
VIGIA_CLAVE_MEDICO="una-clave-larga-de-16-o-mas" node servidor/servidor.js --demo
```

Abre <http://127.0.0.1:8787> (paciente) y <http://127.0.0.1:8787/medico> (médico). `--demo` crea tres pacientes inventados.

| Variable | Para qué |
| --- | --- |
| `VIGIA_CLAVE_MEDICO` | Clave del panel, 16 caracteres como mínimo (obligatoria) |
| `VIGIA_ARCHIVO` y `VIGIA_CLAVE_DATOS` | Guardar en un archivo cifrado; sin ellas, todo se pierde al cerrar |
| `VIGIA_CONSULTORIO` | Nombre que ve el paciente al aceptar |
| `HOST`, `PORT` | Por defecto `127.0.0.1` y `8787` |

**No usarlo con datos reales:** no trae HTTPS. Compartir no avisa al médico al instante.

La clave de `VIGIA_CLAVE_MEDICO` es la del dueño: solo crea y anula las cuentas de los médicos y muestra el registro de accesos. Cada médico entra con la clave de su cuenta, que se ve una sola vez al crearla.

En Cloudflare el mismo panel corre en `staging`, con datos inventados ([cómo abrirlo](docs/despliegue-staging.md#panel-del-médico-en-staging)), y en la web pública, que queda cerrada mientras la app no publique quién responde por los datos (`RESPONSABLE` y `CORREO` en `public/reporte.js`) y mientras no se ponga la clave `VIGIA_CLAVE_MEDICO`. Lo de las cuentas, el registro y el plazo de borrado está por ahora solo en `staging`.

## Publicarlo para probar (Cloudflare Pages)

La rama `staging` está preparada para Cloudflare Pages; los pasos están en [docs/despliegue-staging.md](docs/despliegue-staging.md). Staging publica además la versión de prueba (panel del médico, torniquete, láminas nuevas, reporte anónimo y muestra del panel sin clave). Producción publica la app del paciente y el panel real, con clave.

Al cambiar archivos de la app, corre `node herramientas/version.js`: actualiza la versión de `public/sw.js` y la fecha que ve la persona. Las pruebas fallan si se olvida.

## Probarlo

```bash
node --test pruebas/*.test.js
```

## Archivos

| Archivo | Contenido |
| --- | --- |
| `public/logica.js` | Reglas y textos clínicos, sin pantalla |
| `public/datos.js` | Pacientes, copias, CSV, calendario y WhatsApp |
| `public/app.js` | Pantallas del paciente |
| `public/vistas.js` | Gráficos, cartilla y anotaciones (paciente y médico) |
| `public/compartir.js` | Comunicación con el servidor |
| `public/reporte.js`, `public/reportes.html`, `functions/`, `servidor/reportes.mjs` | Reporte anónimo por distrito, en prueba solo en staging y **apagado en producción** ([detalle](docs/reportes-anonimos.md)) |
| `public/medico.html`, `public/medico.js` | Panel del médico |
| `public/idioma.js` | Traducción al inglés |
| `public/voz/`, `herramientas/voz.py` | Audios grabados de «Escuchar» y el programa que los genera. Si cambia un texto hablado, hay que volver a correrlo |
| `public/vendor/qrcode.js` | Generador de códigos QR (`qrcode-generator` 2.0.4, licencia MIT) |
| `servidor/nucleo.js` | Reglas del consultorio, iguales en los dos servidores |
| `servidor/consultorio.mjs`, `functions/api/[[ruta]].js` | Consultorio en Cloudflare: de prueba en staging, real y con clave en producción |
| `servidor/servidor.js`, `servidor/almacen.js` | Servidor de pruebas en una computadora y almacén cifrado |
| `public/sw.js` | Uso sin internet |
| `pruebas/` | Pruebas de reglas, datos, dictado, servidor e idioma |

## Pendiente de validación médica

- Aviso para ir a un establecimiento de salud aunque no haya signos de alarma (diabetes, hipertensión, embarazo, obesidad, vivir solo o lejos o sin transporte, menos de 1 año, 65 años o más). Fuentes: NTS 211 del Minsa (2024) y guía de la OPS.
- Flujo urinario de referencia: la cartilla usa 1 a 1,5 mL/kg/h en adultos y la NTS 211 usa 0,5 a 1.
- Signos que la norma suma y la cartilla no trae: acumulación de líquidos, hígado agrandado y hematocrito que sube.
- Qué hacer cuando el paciente responde "No estoy seguro".
- Fase del día 7, que la cartilla no muestra.
- Avisos de orina: 6 horas sin anotar, más de 6 horas entre dos orinas y ninguna anotada (NTS 211).
- Se quitaron el contador de 48 horas sin fiebre (no sabía si se tomaban antipiréticos) y las fases por día en la curva.
- Lista de antiinflamatorios y corticoides que la app reconoce (incompleta).
- Redacción de las preguntas de alarma (dolor abdominal, sangrado, somnolencia).
- Textos sobre metamizol (NTS 211).
- Prueba del torniquete (guía del CDC).
- Textos sobre suero oral, paños y ropa ligera, mosquitero, y el aviso de los días 3 a 7 (sección M de [la hoja de reglas](docs/reglas-revision-medica.md)).
- Preguntas de leptospirosis y orden de gravedad del panel.
- Que los botones de mapa manden al hospital con señal de alarma y al centro de salud sin ella.

## Camas de dengue

La lista de hospitales muestra las camas libres según el «Tablero de camas dengue» del Minsa (fuente RENOXI-CAMAS), cada cifra con su fecha, y enlaza el tablero. Un lector en Cloudflare ([`lector-camas/`](lector-camas/worker.mjs)) las lee dos veces al día por el enlace público del tablero; no es una vía oficial y puede dejar de funcionar ([cómo](docs/datos-hospitales.md)). No encontramos una fuente oficial de camas en tiempo real.

## Autor

Vigía Dengue es un proyecto gratuito para la comunidad, hecho por Gustavo MS.

Inspirada en la cartilla de seguimiento del Dr. Juan C. Celis Salinas.

## Antes de usarlo con personas

Ver [docs/pendientes.md](docs/pendientes.md): validación médica, Ley 29733, DIGEMID, piloto y servidor seguro.
