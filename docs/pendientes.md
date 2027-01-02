# Qué está hecho y qué falta

Estado al 01/01/2027.

Lo que pidió el médico revisor, punto por punto, con lo hecho y lo que falta: [comentarios del médico revisor](comentarios-medico-revisor.md).

## Hecho

- Fases 0 a 3 de la app: registro diario, signos de alarma, gráficos, varios pacientes, recordatorios, copias, funciona sin internet, inglés (traducción sin revisar).
- Arreglos de seguridad de la revisión que no necesitaban a un médico.
- Textos en palabras simples, navegación con un solo «Volver» y letra grande.
- Aviso de versión nueva con fecha y atribución.
- Cambios pedidos tras comentarios médicos: líquidos, prevención del zancudo, fase de peligro, un solo signo de alarma basta y automedicación.
- Reporte anónimo por distrito: **en prueba solo en staging**, apagado en producción ([detalle](reportes-anonimos.md)).
- Diseño nuevo, gráfico de temperatura con los días 3 a 7 marcados, PDF creado por la app, lista de hospitales y ubicación.
- Modo noche: sigue al celular y se puede cambiar en «Más».
- Hospitales con UVICLIN primero y cómo llegar, líquidos, prevención, PDF sin nombre ni teléfono salvo que se marque la casilla, contraste, impresión y carga con mala señal.
- Dictado: entiende frases de cuidadores; un «no» de la frase anterior no borra la temperatura que sigue.
- Frenos básicos del reporte anónimo y borrador de consentimiento (en `staging`).
- Reglas publicadas que falta que un médico apruebe (presión, llenado capilar, orina rojiza, paracetamol, suero casero, horas sin fiebre, aviso del remedio para la temperatura): en las dos versiones ([sección N](reglas-revision-medica.md)).
- Panel del médico y «Compartir con mi médico» en Cloudflare, con datos inventados (en `staging`). PDF para la historia clínica desde el panel.
- Aviso en el panel cuando alguien pasa a signo de alarma: número en la pestaña y aviso del navegador mientras la página siga abierta (en `staging`).
- Al dejar de compartir se borra del consultorio lo que envió el paciente; quedan su nombre, el alta y las pruebas del torniquete (en `staging`).
- Reportes: mapa por distrito, trampa contra envíos automáticos y aviso cuando la lista se corta (en `staging`).
- Panel del médico real en la web pública, con clave, aviso de datos y casilla; queda cerrado porque la app no publica quién responde por los datos, y seguiría cerrado aunque se pusiera la clave (31/12/2026). En `staging`, además, una muestra sin clave con pacientes inventados.
- Camas libres por hospital en la lista, con la fecha del dato, leídas solas del tablero del Minsa dos veces al día.
- El autor de la cartilla dio su permiso (lo confirmó el dueño de la app el 30/12/2026).
- Solo en `staging`: una cuenta por médico, registro de accesos y borrado a los 30 días sin datos nuevos (plazo provisional).
- Solo en `staging`: verificador de personas en el reporte anónimo, con las claves de ejemplo de Cloudflare.
- Solo en `staging`: contar vómitos con un toque; la regla enciende la señal sola.
- Solo en `staging`: cuidar desde otro celular (invitación de un solo uso, solo mirar, datos cifrados). Falta probar en dos celulares reales la notificación, la cámara con el QR y la instalación en iPhone.
- Solo en `staging`: el aviso del bebé menor de 3 meses con 38 °C ya no desaparece al día siguiente y el panel lo pone en «Evaluación inmediata». La web pública todavía no lo tiene.

## Falta

### Solo depende del dueño de la app o de un médico

- Probar en un celular real: PDF, dictado, «Escuchar» con la voz grabada y pausa (también sin internet) y GPS. En iPhone, el dictado probarlo en Safari y desde el ícono de inicio (ahí el navegador no lo ofrece y la app manda al micrófono del teclado).
- «Escuchar» en español usa una voz grabada (Alex); en inglés, la voz del celular.
- Pasar [la hoja de reglas](reglas-revision-medica.md) a un médico.
- Antes de usar el panel real con pacientes: registrar el banco de datos ante la autoridad (ANPD) y después consultar a un especialista.
- Poner la clave del panel en Cloudflare, proyecto `vigia-dengue` (la de prueba ya está puesta).
- Encargar la revisión legal y decidir quién responde por los reportes anónimos.
- Dar el correo de contacto para errores.
- Decidir si los reportes anónimos se quedan apagados en producción.
- Revisar los casos inventados y pasarlos al médico: las respuestas que salen de ellos deciden el corte de vómitos, desde cuándo contar las horas sin fiebre, el nivel del bebé, el ibuprofeno en el panel y el hematocrito para la familia.
- Crear las cuentas de los médicos en el panel de prueba y la clave real de Turnstile.
- Decidir los plazos de borrado (hoy, 30 días el panel y 7 días lo de la familia).

### Validación médica

- Las reglas marcadas como pendientes en el [README](../README.md#pendiente-de-validación-médica) y en [la hoja de reglas](reglas-revision-medica.md).
- Días críticos: el gráfico marca del 3 al 7 (NTS 211) y la hoja en PDF marca el 5 y el 6, como la cartilla. Un médico debe decidir cuál vale.
- Procedimiento de la prueba del torniquete (guía del CDC) y las cuatro preguntas de leptospirosis.
- Traducción al inglés.

### Permisos y regulación

- Si la app necesita registro o autorización ante DIGEMID como software de uso médico.
- Ley 29733: consentimiento, política de privacidad y registro del banco de datos, si algún dato sale del celular.

### Hospitales

- Lista de hospitales y UVICLIN: publicada (ver [datos de hospitales](datos-hospitales.md)). Falta probar los teléfonos y actualizarla cada mes.
- Camas libres: la lectura diaria usa el enlace público del tablero, sin garantía del Minsa. Si publica uno nuevo, hay que actualizar el lector ([cómo](datos-hospitales.md)).

### Sin construir

- Botón de errores: espera el correo.
- Reporte anónimo, antes de encenderlo de verdad: revisión de un abogado ([borrador](consentimiento-y-ley-29733.md)), quién responde por los datos y quién lo lee. El verificador de personas pide una clave real creada por el dueño de la app en Cloudflare.
- Pasar a la web pública las cuentas, el registro y el plazo de borrado del panel: hoy la pública tiene una sola clave y sigue cerrada.
- Enlace con la historia clínica: la descarga actual es provisional.

### Piloto

- Protocolo, médico responsable, comité de ética y un número acotado de pacientes con su cartilla en papel en paralelo.
