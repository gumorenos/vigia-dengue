# Qué está hecho y qué falta

Estado al 31/12/2026.

## Hecho

- Fases 0 a 3 de la app: registro diario, signos de alarma, gráficos, varios pacientes, recordatorios, copias, funciona sin internet, inglés (traducción sin revisar).
- Arreglos de seguridad de la revisión que no necesitaban a un médico.
- Textos en palabras simples, navegación con un solo «Volver» y letra grande.
- Aviso de versión nueva con fecha y atribución.
- Cambios pedidos tras comentarios médicos: líquidos, prevención del zancudo, fase de peligro, un solo signo de alarma basta y automedicación.
- Reporte anónimo por distrito: **en prueba solo en staging**, apagado en producción ([detalle](reportes-anonimos.md)).
- Diseño nuevo, gráfico de temperatura con los días 3 a 7 marcados, PDF creado por la app, lista de hospitales y ubicación.
- Modo noche: sigue al celular y se puede cambiar en «Más» (en `staging`).
- Frenos básicos del reporte anónimo y borrador de consentimiento (en `staging`).
- Reglas en prueba, por validar (presión, llenado capilar, orina rojiza, hematocrito, 48 horas sin fiebre): solo en `staging` ([sección N](reglas-revision-medica.md)).
- Panel del médico y «Compartir con mi médico» en Cloudflare, con datos inventados (en `staging`). PDF para la historia clínica desde el panel.

## Falta

### Solo depende de Gustavo o de un médico

- Probar en un celular real: PDF, dictado y GPS.
- Pasar [la hoja de reglas](reglas-revision-medica.md) a un médico.
- Pedir permiso al autor de la cartilla.
- Encargar la revisión legal y decidir quién responde por los reportes anónimos.
- Elegir el correo de contacto para errores.

### Validación médica

- Las reglas marcadas como pendientes en el [README](../README.md#pendiente-de-validación-médica) y en [la hoja de reglas](reglas-revision-medica.md).
- Días críticos: el gráfico marca del 3 al 7 (NTS 211) y la hoja en PDF marca el 5 y el 6, como la cartilla. Un médico debe decidir cuál vale.
- Procedimiento de la prueba del torniquete (guía del CDC) y las cuatro preguntas de leptospirosis.
- Traducción al inglés.

### Permisos y regulación

- Permiso del autor de la cartilla para nombrarlo y para usar su formato.
- Si la app necesita registro o autorización ante DIGEMID como software de uso médico.
- Ley 29733: consentimiento, política de privacidad y registro del banco de datos, si algún dato sale del celular.

### Hospitales

- Lista de hospitales y UVICLIN: publicada (ver [datos de hospitales](datos-hospitales.md)). Falta probar los teléfonos y actualizarla cada mes.

### Sin construir

- Correo de contacto para errores (postergado).
- Reporte anónimo, antes de encenderlo de verdad: revisión de un abogado ([borrador](consentimiento-y-ley-29733.md)), quién responde por los datos y quién lo lee. Ya tiene frenos básicos; para abrirlo al público conviene un verificador de personas.
- Panel con datos reales: una cuenta por médico, registro de quién entra y qué ve, plazo para borrar, copias de la base, revisión legal y decidir quién responde por los datos. El de `staging` es solo para mostrar.
- Aviso al médico cuando llega un signo de alarma: hoy el panel se actualiza solo mientras está abierto. Los avisos del navegador serían gratis; SMS y WhatsApp se pagan.
- Qué queda en el consultorio cuando el paciente deja de compartir.
- Enlace con la historia clínica: la descarga actual es provisional.

### Piloto

- Protocolo, médico responsable, comité de ética y un número acotado de pacientes con su cartilla en papel en paralelo.
