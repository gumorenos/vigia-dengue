# Registro de cambios de las reglas

Aquí se anota cada cambio en las reglas de la app: avisos, cifras y textos que mandan al hospital. **Ninguna regla está validada todavía por un médico.**

Al cambiar una regla se agrega una fila con la fecha, qué cambió, dónde quedó publicado y quién la validó. El detalle de las reglas está en `reglas-revision-medica.md`.

| Fecha | Cambio | Dónde | Validada |
| --- | --- | --- | --- |
| 29/12/2026 | Primeras reglas, a partir de la cartilla de seguimiento en papel y de la NTS 211 del Minsa. | Prueba y producción | No |
| 30/12/2026 | La temperatura sin respuesta de fiebre se pregunta. Se quitan el contador de 48 horas sin fiebre y las fases por día de la curva. Preguntas de alarma más completas, con aviso de sus límites. Se suman obesidad y riesgo social, más antiinflamatorios y corticoides, y el aviso de orina aunque no haya ninguna anotada. | Prueba y producción | No |
| 30/12/2026 | El dictado avisa también con moretones, regla abundante, decaído e inquieto. | Prueba y producción | No |
| 31/12/2026 | Temperatura y fiebre que se contradicen piden revisar. «La fiebre bajó» sale solo el día del cambio. Un «Sí» sin su señal sigue contando como alarma. Una copia antigua no devuelve lo borrado. | Prueba y producción | No |
| 31/12/2026 | Avisos por presión, llenado capilar, orina rojiza, hematocrito y alta. | Solo prueba | No |
| 31/12/2026 | El panel del médico ordena por gravedad (emergencia, inmediata, hoy, programado) y no por número de avisos; agrupa aparte a quien no tiene datos al día y los avisos siguen hasta que el médico los da por resueltos. Sigue lo que escribió el epidemiólogo. La app no pregunta si el sangrado es abundante: queda en evaluación inmediata. | Prueba y producción (en producción, el panel abre solo con la clave) | No |
| 31/12/2026 | Propuesta contra el mosquito (texto en «Ayuda e información» y láminas en `laminas.html`), según lo que escribió el epidemiólogo. | Solo prueba | No |
| 31/12/2026 | Consejos contra el mosquito y una lámina para imprimir (`laminas.html`). Se añade botar el agua del lavado en la tierra, no en el desagüe. | Prueba y producción | No |
| 31/12/2026 | Se puede anotar si hubo atención, las indicaciones y el próximo control. No cambia ni quita ningún aviso. | Prueba y producción | No aplica |
| 01/01/2027 | Según las respuestas del epidemiólogo: fiebre desde 38,0 °C; vómitos 3 en 1 hora o 4 en 6; sangre en el vómito; con 6 horas sin orinar, ir al hospital ahora, y opción «no sé si orinó»; más antecedentes de riesgo (riñones, corazón, hígado, coagulación, defensas, anticoagulantes); piel u ojos amarillos, ir al hospital ahora. | Prueba y producción | No |
| 01/01/2027 | En prueba: fases según la fiebre con horas sin fiebre ni remedios; lo grave anotado antes sigue avisando hasta anotar una atención; registro de remedios, total de paracetamol y aviso de posible repetición; cómo preparar el suero y «no puedo tomar o lo vomito» (ir al hospital); hematocrito que sigue subiendo, ir al hospital ahora. | Solo prueba | No |
| 01/01/2027 | Segunda revisión: la web pública avisa al paciente por presión baja o muy junta, llenado capilar lento, orina rojiza y TGO o TGP de 1000 o más (últimas 24 horas). La hoja y el texto para el médico ya no dicen «Ninguno» si después de responder se anotó un dato grave. Seis remedios más; «no tomo ibuprofeno» ya no avisa. El dictado reconoce «no puedo retener líquidos». La cita no se borra al anotar que no atendieron. Un vaso anotado no cuenta como dato al día en el panel. La orina por hora usa las horas a la centésima. | Prueba y producción | No |
| 01/01/2027 | En prueba: la hoja y el texto para el médico llevan los remedios anotados y «no pudo tomar líquidos»; una vitamina o el suero ya no cuentan como remedio que baja la fiebre; con una sola medida sin fiebre el titular ya no dice «La fiebre bajó». | Solo prueba | No |
