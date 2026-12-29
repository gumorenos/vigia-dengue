# Vigía Dengue

App web para seguir en casa a un paciente con dengue, basada en una cartilla de seguimiento en papel. Pensada para celular, instalable y usable sin internet.

**Versión en pruebas: no usar con pacientes reales.** No diagnostica ni reemplaza al médico, y varias reglas están pendientes de validación médica.

## Qué hace

Fase 0 (prototipo):

- Ficha, registro diario del día 1 al 10, análisis y flujo urinario calculado (mL ÷ (kg × horas), sin calificarlo).
- Revisión guiada de los signos de alarma y botón directo "Tengo un signo de alarma".
- Gráficos, vista para el médico y datos de ejemplo.

Fase 1:

- Instalable y sin internet (manifiesto y service worker).
- Recordatorios en el calendario del celular (archivo `.ics` o Google Calendar). No hay recordatorios por mensaje: necesitan un servidor.
- Contador de líquidos; la meta solo la pone el médico, la app no propone ninguna.
- Avisos sobre metamizol y sobre 6 horas sin orina anotada.
- Seguimiento de 48 horas sin fiebre.
- Varios pacientes para quien cuida.
- Enviar o compartir el resumen (WhatsApp) y copiarlo.
- Cartilla de una hoja A4 para imprimir o guardar en PDF.
- Copia de seguridad, restauración (suma, no borra) y hoja de cálculo CSV.

Los datos se guardan solo en el navegador (`localStorage`). Salen del celular solo si la persona los envía, comparte, imprime o copia.

## Usarlo

No hay nada que compilar ni instalar. La app está en `public/`:

```bash
python3 -m http.server 8000 --directory public
```

Abre <http://localhost:8000>. El uso sin internet y la instalación solo funcionan desde `localhost` o una dirección `https`.

## Publicarlo para probar (Cloudflare Pages)

Todavía no está publicado. Para hacerlo: crear un proyecto de Pages con este repositorio, sin comando de compilación y con `public` como carpeta de salida. `public/_headers` ya trae las cabeceras de seguridad y pide a los buscadores no indexarlo.

Al cambiar archivos de la app, sube el número de `VERSION` en `public/sw.js`.

## Probarlo

```bash
node --test pruebas/*.test.js
```

## Archivos

| Archivo | Contenido |
| --- | --- |
| `public/logica.js` | Reglas y textos clínicos, sin pantalla |
| `public/datos.js` | Pacientes, copias, CSV, calendario y WhatsApp |
| `public/app.js` | Pantallas |
| `public/sw.js` | Uso sin internet |
| `pruebas/` | Pruebas de reglas y datos |

## Pendiente de validación médica

- Aviso para consultar aunque no haya signos de alarma (diabetes, hipertensión, embarazo, menos de 1 año, 65 años o más). Fuentes: NTS 211 del Minsa (2024) y guía de la OPS.
- Flujo urinario de referencia: la cartilla usa 1 a 1,5 mL/kg/h en adultos y la NTS 211 usa 0,5 a 1.
- Signos que la norma suma y la cartilla no trae: acumulación de líquidos, hígado agrandado y hematocrito que sube.
- Qué hacer cuando el paciente responde "No estoy seguro".
- Fase del día 7, que la cartilla no muestra.
- Aviso de 6 horas sin orina anotada (NTS 211).
- Regla de las 48 horas sin fiebre: se cuenta entre anotaciones de "sin fiebre" y se reinicia si pasa más de un día sin anotar.
- Textos sobre metamizol (NTS 211).

## Antes de usarlo con personas

Los datos de salud son datos sensibles según la Ley 29733: hace falta consentimiento por escrito (puede ser electrónico) y una política de privacidad. También conviene consultar a DIGEMID si la app cuenta como dispositivo médico.
