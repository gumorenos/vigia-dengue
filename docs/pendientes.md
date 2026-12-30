# Pendientes que no se resuelven con código

Lo que falta antes de usar Vigía Dengue con personas. Ninguno de estos puntos está hecho.

## Validación médica

- Revisar las reglas y textos marcados como «Pendiente de validación médica» (lista en el README).
- Confirmar el procedimiento de la prueba del torniquete del panel (se tomó de la guía del CDC: punto medio de la presión, 5 minutos, 2 de espera, positiva desde 10 petequias por pulgada cuadrada).
- Revisar las 4 preguntas de leptospirosis y el texto que las acompaña.
- Revisar la traducción al inglés.

## Reporte anónimo (apagado)

Antes de encenderlo faltan la protección contra envíos falsos o repetidos, la lista oficial de distritos y la revisión de la Ley 29733. Ver [reportes-anonimos.md](reportes-anonimos.md).

## Revisión regulatoria

- Consultar a DIGEMID si la app cuenta como dispositivo médico.
- Ley 29733 (datos personales): los datos de salud son sensibles. Hace falta consentimiento expreso, política de privacidad, banco de datos declarado y medidas de seguridad. El consentimiento de la pantalla actual es un borrador.
- Definir quién es el responsable de los datos cuando hay consultorio.

## Piloto formal

- Definir con el médico: cuántos pacientes, criterios de entrada, qué se mide (por ejemplo, anotaciones por día y signos de alarma detectados) y quién atiende los avisos.
- Dejar claro a cada participante que compartir no avisa a nadie al instante.

## Qué queda en el consultorio al dejar de compartir

Se borra lo que envió el paciente. Quedan el nombre con el que lo registraron y los resultados de la prueba del torniquete, porque son registros del consultorio. La pantalla de consentimiento lo dice. Con datos reales, confirmar el plazo y la forma de borrado al revisar la Ley 29733.

## Enlace con la historia clínica

Hoy el panel solo descarga un archivo JSON con un formato provisional (`vigia-dengue-provisional-1`). Falta saber qué sistema usa el consultorio y qué formato acepta (por ejemplo HL7 FHIR) antes de integrar nada.

## Servidor para datos reales

El servidor de `servidor/` es solo para pruebas. Antes de publicarlo faltaría:

- HTTPS.
- Una cuenta por médico, en lugar de una sola clave de consultorio, y registro de quién vio qué.
- Base de datos con copias de respaldo y plazo de borrado.
- Alojamiento elegido y revisado (tiene costo).
