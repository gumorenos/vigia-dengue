# Comentarios del médico revisor: qué pide, qué se hizo y qué falta

Estado al 31/12/2026. Reúne los tres envíos del médico revisor, resumidos con palabras propias:

1. [Primer comentario](#1-primer-comentario-siete-mejoras): siete mejoras.
2. [Segunda carta](#2-segunda-carta-diez-mejoras): diez mejoras.
3. [Formulario de reglas](#3-formulario-de-reglas): sus respuestas.

**La app todavía no está validada.** Estos comentarios no equivalen a una validación formal.

## Cómo leer esto

**Dónde está lo hecho**

- **En las dos:** producción (https://vigia-dengue.pages.dev) y prueba (https://vigia-dengue-staging.pages.dev).
- **Solo prueba:** únicamente en la segunda dirección.

Se comparó con el código publicado. En vivo se miraron las pantallas Hoy, Ayuda e información, Centros de atención, la lámina, el reporte y el panel. No se probó en un celular real.

**Por qué falta algo**

- **Confirmación:** cambia una regla o un consejo médico. Se aplica cuando el médico confirme las dudas; las preguntas están preparadas y todavía no se le han enviado.
- **Sin programar:** no depende de nadie; aún no se ha hecho.
- **Prueba con personas:** necesita celulares reales o usuarios.
- **Institución:** necesita un servidor, un equipo responsable o un comité.
- **Datos personales:** necesita registro ante la autoridad y consulta legal.

## 1. Primer comentario: siete mejoras

Termina diciendo que la app es buena y pide que se le avise cuando se mejore.

### 1.1 Hidratación

- **Pide:** priorizar las sales de rehidratación oral, dar recomendaciones según cada persona y anotar los líquidos y las veces que orina.
- **Ya está (en las dos):** se recomienda suero oral; se anota cada toma y si fue suero; meta del día solo si la indicó un médico; cada orina y cuántas veces hoy; aviso de preguntar antes si hay diabetes, presión alta, mal del corazón o de riñón, o embarazo.
- **Falta:** recomendaciones propias de cada persona.
- **Por qué:** confirmación. La app no inventa cantidades.

### 1.2 Establecimientos y unidades de dengue

- **Pide:** ante una señal de alarma, mostrar los establecimientos más cercanos, las camas reportadas, cómo llegar y teléfonos. No retrasar la atención porque no figuren camas.
- **Ya está (en las dos):** lista por GPS o por departamento, provincia y distrito; unidades de dengue (UVICLIN); camas libres con la fecha del dato, leídas del tablero del Minsa dos veces al día; «Cómo llegar», teléfono, SAMU 106 y el texto que pide no esperar por las camas.
- **Falta:** probar los teléfonos; 12 establecimientos no tienen teléfono y 7 no tienen punto en el mapa; no incluye clínicas.
- **Por qué:** sin programar, y depende de lo que traigan los registros oficiales. El enlace al tablero no tiene garantía del Minsa.

### 1.3 Evitar nuevos contagios

- **Pide:** desde la sospecha, mosquitero en casa y en la cama, repelente para el paciente y la familia y eliminar criaderos.
- **Ya está (en las dos):** consejo en Hoy hasta el día 10, en «Cuidados en casa» y en Ayuda e información, y una lámina para imprimir (`/laminas`).
- **Falta:** que un médico apruebe el texto y la lámina.
- **Por qué:** confirmación.

### 1.4 Fase crítica

- **Pide:** avisos según el día de enfermedad y dejar claro que sin fiebre no se está fuera de peligro.
- **Ya está (en las dos):** aviso y franja en el gráfico del día 3 al 7; «La fiebre bajó» y «Todavía no pasó».
- **Falta:** decidir los días críticos. El gráfico marca del 3 al 7 y la hoja en PDF marca el 5 y el 6, como la cartilla.
- **Por qué:** confirmación. Ver también las fases por fiebre en [3.2](#32-días-de-más-cuidado).

### 1.5 Un solo signo de alarma basta

- **Pide:** indicar atención inmediata con un solo signo, sin esperar el diagnóstico.
- **Ya está (en las dos):** pantalla roja «Ve al hospital» con un solo signo.
- **Falta:** nada de lo que pide en este punto.

### 1.6 No automedicarse

- **Pide:** enseñar a manejar la fiebre con paracetamol indicado por un médico y medios físicos, y advertir contra antiinflamatorios y corticoides.
- **Ya está (en las dos):** esas advertencias; paños tibios y ropa delgada; aviso si el paciente anota un remedio de la lista; metamizol solo si un médico lo revisó.
- **Falta:** ampliar la lista y anotar las dosis ([3.7](#37-medicamentos-y-cuidados)).
- **Por qué:** confirmación y sin programar.

### 1.7 Vigilancia con reportes anónimos

- **Pide:** usar reportes anónimos para ver focos y anticipar la demanda, como complemento de la vigilancia oficial.
- **Ya está (solo prueba):** reporte por distrito, con conteo y mapa. En producción está apagado.
- **Falta:** encenderlo de verdad, decidir quién lo recibe y lo lee y sumar un control contra envíos falsos.
- **Por qué:** datos personales e institución. Ver [reportes anónimos](reportes-anonimos.md).

## 2. Segunda carta: diez mejoras

Lo que repite del primer comentario se remite a la sección 1.

### 2.1 Seguimiento diario guiado

- **Pide:** un asistente diario con cinco tareas (signos de alarma, temperatura, hidratación, orina y próximo control), fácil para quien tiene poca experiencia.
- **Ya está (en las dos):** las cinco cosas se pueden revisar o anotar desde Hoy; aviso del próximo control; recordatorios.
- **Falta:** que la app guíe las tareas del día una por una.
- **Por qué:** confirmación de qué tareas y cada cuánto; luego, programar.

### 2.2 Avisos que no se borran solos

- **Pide:** que un aviso grave siga hasta que se anote la atención, aunque luego salga una cifra normal o se cierre la pantalla.
- **Ya está:** en las dos, la señal de alarma anotada mantiene la pantalla roja hasta que la persona la borre como error. En el panel del médico los avisos siguen hasta darlos por resueltos (en producción el panel está cerrado; en prueba hay una muestra).
- **Falta:** que los demás avisos graves del paciente también persistan.
- **Por qué:** confirmación de cuáles son graves.

### 2.3 Directorio de unidades de dengue

- **Pide:** ordenar por cercanía y capacidad de resolver, separar camas de dengue y camas generales, mostrar fecha y hora y no demorar una emergencia buscando cama.
- **Ya está (en las dos):** cercanía, categoría del establecimiento, las dos clases de camas, fecha del dato y hora de la última revisión ([1.2](#12-establecimientos-y-unidades-de-dengue)).
- **Falta:** ordenar por capacidad de resolver.
- **Por qué:** confirmación del criterio.

### 2.4 Plan de hidratación personal

- **Pide:** meta puesta por el médico, avance, suero oral aparte de otros líquidos, cómo preparar el suero, tolerancia y vómitos; sin metas automáticas en condiciones especiales.
- **Ya está (en las dos):** meta del médico, barra de avance, suero oral aparte y sin metas automáticas.
- **Falta:** preparación del suero, y registro de tolerancia y de vómitos.
- **Por qué:** el texto de preparación necesita confirmación; los registros están sin programar.

### 2.5 Modo cuidador

- **Pide:** perfiles, recordatorios y permisos para quien cuida.
- **Ya está (en las dos):** varios pacientes en un celular y recordatorios.
- **Falta:** que otra persona siga al paciente desde su propio celular, con permiso.
- **Por qué:** institución y datos personales: necesita un servidor con datos de salud.

### 2.6 Educación visual sin internet

- **Pide:** láminas que se puedan descargar sobre signos de alarma, fiebre e hidratación, no automedicarse, criaderos, repelente y mosquitero.
- **Ya está (en las dos):** lámina del mosquito y textos cortos en Ayuda e información.
- **Falta:** las demás láminas.
- **Por qué:** confirmación del contenido.

### 2.7 Resumen para el médico

- **Pide:** destacar sucesos, avisos, evolución de los análisis, líquidos, remedios, horas desde que bajó la fiebre y diferenciar lo que falta de lo normal, con fecha y hora.
- **Ya está (en las dos):** resumen con gráficos, anotaciones con fecha y hora y atención recibida; PDF y envío por WhatsApp.
- **Falta:** destacar avisos y tendencias, horas sin fiebre y remedios tomados.
- **Por qué:** sin programar; las horas sin fiebre además necesitan confirmación.

### 2.8 Seguimiento de la atención

- **Pide:** anotar si fue atendido, evaluado y qué le indicaron, sin dar a entender que un médico lo está vigilando.
- **Ya está (en las dos):** «¿Fuiste a un control?» y «Qué te dijeron», con el aviso de que no quita ninguna alarma ni avisa a nadie.
- **Falta:** nada de lo que pide en este punto.

### 2.9 Accesibilidad

- **Pide:** que funcione sin internet, con audio, dibujos, botones grandes y palabras simples.
- **Ya está (en las dos):** funciona sin internet, letra grande, botones grandes, textos simples, «Escuchar» y dictado.
- **Falta:** probar el audio en un celular real y la app con personas de poca escolaridad.
- **Por qué:** prueba con personas.

### 2.10 Validación clínica formal

- **Pide:** comité asesor, registro de versiones de las reglas, pruebas de seguridad y un estudio con pacientes. Después, seguimiento a distancia para establecimientos, con protección de datos y un equipo responsable.
- **Ya está:** [registro de cambios de las reglas](cambios-de-reglas.md) y aviso de que la app no está validada.
- **Falta:** todo lo demás.
- **Por qué:** institución y datos personales.

## 3. Formulario de reglas

### 3.1 Señales de alarma

- **Pide:** mantener que una sola basta. Precisar los vómitos persistentes (3 o más en una hora, o 4 o más en seis, sin esperar a esa cifra si no retiene líquidos o empeora). Nombrar cada tipo de sangrado. Distinguir los signos de posible choque sin quitar urgencia a los demás. Sumar acumulación de líquidos, hígado agrandado y hematocrito que sube como hallazgos que evalúa un médico.
- **Ya está:** en las dos, una sola basta y se nombran encías, nariz, moretones y sangrado vaginal; los tres hallazgos figuran como pendientes en «Para el médico». Solo prueba: orina con sangre y heces negras.
- **Falta:** sangre en vómitos nombrada, criterio de vómitos, grupo de posible choque para el paciente y preguntar por los tres hallazgos.
- **Por qué:** confirmación.

### 3.2 Días de más cuidado

- **Pide:** dejar los días 3 a 7 solo como guía y seguir las fases según la fiebre. Anotar la última fiebre y cada remedio para la fiebre. Vigilar más en las 24 a 48 horas después de que baje. Evaluación médica diaria. Sin fiebre no es estar recuperado.
- **Ya está (en las dos):** días 3 a 7 como guía, temperatura con fecha y hora y el mensaje de que bajar la fiebre no es sanar.
- **Falta:** fases según la fiebre, registro de cada remedio y vigilancia de 24 a 48 horas.
- **Por qué:** confirmación.

### 3.3 Grupos de riesgo

- **Pide:** además de los actuales, enfermedad del riñón, corazón o hígado, problemas de coagulación, defensas bajas y anticoagulantes. Edad en meses en los lactantes. Preguntar por cuidador, transporte, líquidos y acceso a seguimiento sin etiquetas que ofendan.
- **Ya está (en las dos):** diabetes, presión alta, embarazo, obesidad, vive solo o lejos, 65 años o más, menos de un año y un campo para otra enfermedad.
- **Falta:** las enfermedades nuevas como casillas, los meses de edad y las preguntas de apoyo.
- **Por qué:** confirmación.

### 3.4 Orina

- **Pide:** hora, cantidad y veces; separar «no oriné», «oriné sin medir» y «no sé»; con 6 horas o más sin orinar, evaluación inmediata; sin anotación, preguntar antes de suponer; calcular la orina por hora solo con datos válidos.
- **Ya está (en las dos):** cantidad, horas desde la anterior, color, «orinó sin medir», pregunta a las 6 horas sin anotar y cálculo solo con peso, cantidad y horas.
- **Falta:** decir «ve ya» en vez de «habla con tu médico» y la opción «no sé».
- **Por qué:** confirmación.

### 3.5 Temperatura que no coincide con lo marcado

- **Pide:** usar 38,0 °C o más, considerar dónde y cómo se midió, separar fiebre medida de fiebre sentida, anotar remedios y no dar por bajada la fiebre con una sola lectura.
- **Ya está (en las dos):** con más de 38 °C pide revisar sin borrar nada. Con 38,0 exactos no, salvo que marques «No» y la temperatura iguale o supere una anterior marcada con fiebre.
- **Falta:** lugar y forma de medir, fiebre sentida, remedios y la regla de la sola lectura.
- **Por qué:** confirmación.

### 3.6 Líquidos

- **Pide:** mantener la meta del médico; sumar como referencia, no como meta, al menos 2 litros al día en un adulto sin restricciones; tomas pequeñas y frecuentes; anotar vómitos y tolerancia; no forzar en niños, embarazadas, mayores ni enfermos del corazón o riñón.
- **Ya está (en las dos):** meta del médico, suero oral aparte y aviso de preguntar antes en condiciones especiales.
- **Falta:** la referencia de 2 litros, cómo preparar y tomar el suero, vómitos y tolerancia.
- **Por qué:** confirmación y sin programar.

### 3.7 Medicamentos y cuidados

- **Pide:** anotar paracetamol (presentación, dosis, hora y total en 24 horas), avisar si se repite en antigripales o hay mal del hígado; tratar el metamizol según la norma sin igualarlo a los antiinflamatorios; no mandar a suspender tratamientos propios.
- **Ya está:** en las dos, las advertencias, el metamizol y los cuidados en casa. Solo prueba: «si ya tomas un remedio recetado, pregunta antes de dejarlo».
- **Falta:** registro de dosis y total, avisos de repetición e hígado, y llevar a producción el texto del remedio recetado.
- **Por qué:** confirmación.

### 3.8 Leptospirosis

- **Pide:** preguntar por más exposiciones; con fiebre y exposición, evaluación el mismo día; con piel amarilla, falta de aire, sangrado, confusión o poca orina, derivar ya; no confirmar ni descartar por síntomas.
- **Ya está (en las dos):** cuatro preguntas (agua o barro, ratas, dolor de piernas o espalda, ojos rojos) y el consejo de contarlo al médico o ir a un centro de salud.
- **Falta:** las exposiciones que faltan, los plazos «el mismo día» y «ya», la piel amarilla y otras causas como malaria.
- **Por qué:** confirmación.

### 3.9 Mosquitos

- **Pide:** cada semana vaciar y refregar los recipientes por dentro, tapar tanques, botar lo inservible, proteger al enfermo y a la familia también de día y explicar que cambiar el agua no quita los huevos.
- **Ya está (en las dos):** en Ayuda e información y en la lámina, con el aviso de botar el agua en la tierra.
- **Falta:** aprobación del texto.
- **Por qué:** confirmación.

### 3.10 Cifras de aviso

| Lo que pide | Estado |
| --- | --- |
| Presión máxima menor de 90, cifras juntas (20 o menos) o llenado capilar de más de 2 s: ir ya | Solo prueba; el panel también lo usa |
| En niños, usar cifras por edad | Falta (confirmación) |
| Sin edad anotada, preguntarla sin demorar el aviso | Parcial: avisa igual, no la pregunta (sin programar) |
| Orina bajo 0,5 mL/kg/h sostenida: ir ya | Falta (confirmación) |
| Orina rojiza: ir ya | Solo prueba; el panel la marca |
| Orina marrón que sigue: valorar el mismo día | Solo en el panel |
| Hematocrito que sube: ver hoy; si sigue subiendo, ir ya | Solo prueba, «muestra hoy»; el panel distingue dos subidas seguidas |
| Subida seguida medida con 6 h de diferencia | Falta (sin programar) |
| Plaquetas y leucocitos como tendencia, sin clasificar por una cifra | En las dos: gráfico de plaquetas y lista de leucocitos |
| TGO o TGP de 1000 o más: ir ya | Solo en el panel |
| Pulso según la edad | La app no avisa por pulso |

### 3.11 Horas sin fiebre

- **Pide:** 48 horas sin fiebre y sin remedios no bastan solas. Contar las horas, mostrar «continúa vigilando» y nunca declarar solo que pasó el peligro.
- **Ya está:** en las dos, la app nunca dice que pasó el peligro. Solo prueba: el texto de las 48 horas.
- **Falta:** el contador y «tiempo no determinable» cuando faltan datos.
- **Por qué:** confirmación.

### 3.12 Respuestas cortas

- **Orina de referencia en adultos, 0,5 a 1 mL/kg/h:** la app muestra el número sin calificarlo. Falta usarla (confirmación).
- **Signos de la norma a sumar:** ver [3.1](#31-señales-de-alarma).
- **Torniquete positivo desde 10 petequias:** ya está en el panel del médico.

### 3.13 Orden de pacientes en el panel

- **Pide:** por gravedad (emergencia, inmediata, hoy, programado), con un grupo aparte para quien no tiene datos al día y avisos hasta que se resuelvan.
- **Ya está (en las dos):** así ordena. En producción el panel está cerrado; en prueba hay una muestra con pacientes inventados.
- **Falta:** abrirlo a pacientes reales.
- **Por qué:** datos personales.

### 3.14 Remedios peligrosos que faltan

- **Pide:** sumar otros antiinflamatorios y salicilatos, reconocer combinaciones por principio activo, avisar paracetamol repetido y registrar anticoagulantes como remedios a revisar, sin mandar a suspenderlos.
- **Ya está (en las dos):** reconoce los antiinflamatorios y corticoides más usados y algunas marcas.
- **Falta:** todo lo que pide.
- **Por qué:** confirmación, y validar la lista con farmacología.

### 3.15 Reglas y avisos que faltan

| Lo que pide | Estado |
| --- | --- |
| Aviso inmediato al anotar una cifra o hallazgo grave | En las dos para las señales de alarma; para las cifras, solo prueba |
| Revisión diaria de señales | Parcial: el botón existe, no hay tarea diaria (sin programar) |
| Contador de horas sin fiebre | Falta (confirmación) |
| Recordatorio de controles | En las dos |
| Anotar tolerancia de líquidos | Falta (sin programar) |
| Camas a la vista con su fecha y camino al lugar | En las dos |
| No decir «bajo riesgo» con datos incompletos | En las dos: no lo dice |
| Botón de emergencia, atención anotada y varios pacientes | En las dos |
| Manejo seguro de los datos | Parcial: quedan en el celular salvo que la persona acepte enviar; falta registro y consulta legal |
| Lista contra el mosquito | En las dos |
| Validar reglas, privacidad, accesibilidad y desempeño antes del uso clínico | Falta (institución) |

## Lo demás que espera una respuesta médica

Los textos de la app que dicen «Falta que un médico apruebe» y el apartado «Por confirmar con un médico» de la pestaña «Para el médico». El detalle de cada regla está en [la hoja de reglas](reglas-revision-medica.md).
