# Reporte anónimo: consentimiento y Ley 29733

**Borrador orientativo para que lo revise un abogado. No es asesoría legal.** Preparado el 30/12/2026 a partir de la [Ley 29733](https://www.smv.gob.pe/Uploads/Ley_29733_vigente_2025.pdf) y su [Reglamento, D.S. 016-2024-JUS](https://www.smv.gob.pe/Uploads/DS016_2024_JUS.pdf), en copias publicadas por la SMV. Hay que confirmar la versión vigente en el diario oficial.

## Texto de consentimiento propuesto

Lo que la app muestra hoy en staging es la versión corta. La completa sería:

> **Reporte anónimo de dengue**
>
> **Para qué.** Contar en qué distritos hay más casos con dengue que se siguen en casa.
>
> **Qué se envía.** Distrito, semana, rango de edad, día de enfermedad y si anotaste una señal de alarma. No se envía tu nombre, DNI, teléfono ni ubicación.
>
> **Quién responde por los datos.** [NOMBRE, DIRECCIÓN Y CORREO].
>
> **Quién los ve.** [PERSONAS O INSTITUCIÓN].
>
> **Dónde se guardan.** En una base de Cloudflare fuera del Perú ([PAÍS]).
>
> **Cuánto tiempo.** [PLAZO].
>
> **Es voluntario.** Si no lo envías, la app funciona igual.
>
> **Tus derechos.** Como el reporte no lleva nombre, después de enviarlo no se puede buscar, corregir ni borrar el tuyo. Para preguntas, escribe a [CORREO].
>
> ☐ Acepto enviar estos datos.

Para un menor de 14 años consiente quien tenga la patria potestad o la tutela. Falta que el abogado diga cómo debe decirlo la pantalla.

## Preguntas para el abogado

1. **¿Es un dato personal?** La ley deja sin consentimiento los datos anonimizados o disociados (art. 14). El reporte no lleva identificadores, pero en un distrito pequeño, la combinación de semana, edad y día podría señalar a alguien. El resumen oculta los grupos de menos de 5; la base sí guarda cada fila.
2. **La dirección de internet.** El servidor la usa al recibir el envío para hacer la marca del freno. ¿Eso es tratamiento de un dato personal y hay que informarlo así?
3. **Forma del consentimiento.** Los datos de salud son sensibles y la ley pide consentimiento por escrito (art. 13.6). El reglamento admite firma manuscrita, digital, electrónica u otro mecanismo que garantice la voluntad (art. 8). ¿Basta una casilla marcada?
4. **Excepción de salud pública.** El art. 14 tiene supuestos para datos de salud por razones de salud pública y estudios epidemiológicos. ¿Aplica a un proyecto particular o solo con el Minsa?
5. **Información previa.** Revisar que el texto cubra todo lo que piden el art. 18 de la ley y el art. 6 del reglamento.
6. **Envío al extranjero.** La base de prueba quedó en el este de Norteamérica. La ley (art. 15) y el reglamento (arts. 18 a 21) piden garantías y comunicar el flujo a la Dirección General de Protección de Datos Personales.
7. **Registro del banco de datos** en el Registro Nacional (ley art. 34; reglamento arts. 42 a 45). Es gratuito.
8. **Incidentes de seguridad.** El reglamento pide avisar los graves en 48 horas (art. 34). ¿Quién lo haría?
9. **Oficial de datos personales.** El art. 37 lo exige en algunos casos, con plazos escalonados. ¿Aplica aquí?

## Decisiones que faltan (no son del abogado)

- Quién responde por los datos: una persona o una institución.
- Quién puede ver el resumen y con qué fin.
- Cuánto tiempo se guardan.
