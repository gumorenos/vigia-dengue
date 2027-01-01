# Comentarios del médico revisor: qué pide, qué se hizo y qué falta

Estado al 01/01/2027. Reúne los cuatro envíos del médico revisor, resumidos con palabras propias:

1. [Primer comentario](#1-primer-comentario-siete-mejoras): siete mejoras.
2. [Segunda carta](#2-segunda-carta-diez-mejoras): diez mejoras.
3. [Formulario de reglas](#3-formulario-de-reglas): sus respuestas.
4. [Respuesta a las dudas](#4-respuesta-a-las-dudas-0101): lo último que envió. Donde difiera de las secciones anteriores, vale esta.

**La app todavía no está validada.** Estos comentarios no equivalen a una validación formal.

## Cómo leer esto

**Dónde está lo hecho**

- **En las dos:** producción (https://vigia-dengue.pages.dev) y prueba (https://vigia-dengue-staging.pages.dev).
- **Solo prueba:** únicamente en la segunda dirección.

Se comparó con el código publicado. En vivo se miraron las pantallas Hoy, Ayuda e información, Centros de atención, la lámina, el reporte y el panel. No se probó en un celular real.

**Por qué falta algo**

- **Confirmación:** cambia una regla o un consejo médico. Se aplica o pasa a producción cuando el médico confirme las dudas; las preguntas se le enviaron el 31/12 y respondió el 01/01 (sección 4). Lo que ya había respondido con claridad está programado desde el 01/01/2027.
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
- **Solo prueba:** fases según la fiebre ([3.2](#32-días-de-más-cuidado)).
- **Falta:** decidir los días críticos. El gráfico marca del 3 al 7 y la hoja en PDF marca el 5 y el 6, como la cartilla.
- **Por qué:** confirmación.

### 1.5 Un solo signo de alarma basta

- **Pide:** indicar atención inmediata con un solo signo, sin esperar el diagnóstico.
- **Ya está (en las dos):** pantalla roja «Ve al hospital» con un solo signo.
- **Falta:** nada de lo que pide en este punto.

### 1.6 No automedicarse

- **Pide:** enseñar a manejar la fiebre con paracetamol indicado por un médico y medios físicos, y advertir contra antiinflamatorios y corticoides.
- **Ya está (en las dos):** esas advertencias; paños tibios y ropa delgada; aviso si el paciente anota un remedio de la lista; metamizol solo si un médico lo revisó.
- **Solo prueba:** registro de remedios y dosis ([3.7](#37-medicamentos-y-cuidados)).
- **Falta:** ampliar la lista.
- **Por qué:** confirmación.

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
- **Desde el 01/01/2027, en las dos:** presión baja o con cifras juntas, llenado lento, orina rojiza y TGO o TGP de 1000 o más se avisan en Hoy durante 24 horas.
- **También en las dos (01/01):** esos avisos, 6 horas sin orinar y no poder tomar líquidos se quedan en Hoy hasta que se anote una atención y, después, se respondan No las ocho preguntas.
- **Falta:** confirmar cuáles son graves y quién puede dar por resuelto un aviso; después, pasarlo a producción.
- **Por qué:** confirmación.

### 2.3 Directorio de unidades de dengue

- **Pide:** ordenar por cercanía y capacidad de resolver, separar camas de dengue y camas generales, mostrar fecha y hora y no demorar una emergencia buscando cama.
- **Ya está (en las dos):** cercanía, categoría del establecimiento, las dos clases de camas, fecha del dato y hora de la última revisión ([1.2](#12-establecimientos-y-unidades-de-dengue)).
- **Falta:** ordenar por capacidad de resolver.
- **Por qué:** confirmación del criterio.

### 2.4 Plan de hidratación personal

- **Pide:** meta puesta por el médico, avance, suero oral aparte de otros líquidos, cómo preparar el suero, tolerancia y vómitos; sin metas automáticas en condiciones especiales.
- **Ya está (en las dos):** meta del médico, barra de avance, suero oral aparte y sin metas automáticas.
- **Solo prueba:** «prepara el suero como dice el envase» y un botón «no puedo tomar o lo vomito», que manda ir al hospital.
- **Falta:** un texto de preparación propio y anotar cuántos vómitos hubo.
- **Por qué:** confirmación.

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
- **Falta:** destacar en el resumen los avisos, las tendencias, las horas sin fiebre y los remedios tomados.
- **Por qué:** sin programar.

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
- **Ya está:** en las dos, una sola basta; se nombran encías, nariz, sangre en el vómito, moretones y sangrado vaginal; los vómitos cuentan con 3 en 1 hora o 4 en 6, sin esperar si no retiene líquidos; los tres hallazgos figuran como pendientes en «Para el médico». Solo prueba: orina con sangre y heces negras.
- **Falta:** grupo de posible choque para el paciente y preguntar por los tres hallazgos.
- **Por qué:** confirmación.

### 3.2 Días de más cuidado

- **Pide:** dejar los días 3 a 7 solo como guía y seguir las fases según la fiebre. Anotar la última fiebre y cada remedio para la fiebre. Vigilar más en las 24 a 48 horas después de que baje. Evaluación médica diaria. Sin fiebre no es estar recuperado.
- **Ya está:** en las dos, días 3 a 7 como guía, temperatura con fecha y hora y el mensaje de que bajar la fiebre no es sanar. Solo prueba: fases según la fiebre, registro de cada remedio y vigilancia de las 24 a 48 horas después de que baja.
- **Falta:** la evaluación médica diaria y pasar las fases a producción.
- **Por qué:** confirmación.

### 3.3 Grupos de riesgo

- **Pide:** además de los actuales, enfermedad del riñón, corazón o hígado, problemas de coagulación, defensas bajas y anticoagulantes. Edad en meses en los lactantes. Preguntar por cuidador, transporte, líquidos y acceso a seguimiento sin etiquetas que ofendan.
- **Ya está (en las dos):** diabetes, presión alta, embarazo, obesidad, mal del riñón, corazón o hígado, problemas de coagulación, defensas bajas, anticoagulantes, vive solo o lejos, 65 años o más, menos de un año y un campo para otra enfermedad.
- **Falta:** las preguntas de apoyo. Los meses de edad ya se anotan en las dos.
- **Por qué:** confirmación.

### 3.4 Orina

- **Pide:** hora, cantidad y veces; separar «no oriné», «oriné sin medir» y «no sé»; con 6 horas o más sin orinar, evaluación inmediata; sin anotación, preguntar antes de suponer; calcular la orina por hora solo con datos válidos.
- **Ya está (en las dos):** cantidad, horas desde la anterior, color, «orinó sin medir», «no sé», pregunta a las 6 horas sin anotar, «ve al hospital ahora» si lleva 6 horas o más sin orinar y cálculo solo con peso, cantidad y horas.
- **Falta:** nada de lo que pide en este punto.

### 3.5 Temperatura que no coincide con lo marcado

- **Pide:** usar 38,0 °C o más, considerar dónde y cómo se midió, separar fiebre medida de fiebre sentida, anotar remedios y no dar por bajada la fiebre con una sola lectura.
- **Ya está:** en las dos, desde 38,0 °C cuenta como fiebre y, si se marcó «No», pide revisar sin borrar nada. Solo prueba: registro de remedios y no dar por bajada la fiebre con una sola lectura.
- **Falta:** lugar y forma de medir y fiebre sentida.
- **Por qué:** confirmación.

### 3.6 Líquidos

- **Pide:** mantener la meta del médico; sumar como referencia, no como meta, al menos 2 litros al día en un adulto sin restricciones; tomas pequeñas y frecuentes; anotar vómitos y tolerancia; no forzar en niños, embarazadas, mayores ni enfermos del corazón o riñón.
- **Ya está:** en las dos, meta del médico, suero oral aparte y aviso de preguntar antes en condiciones especiales. Solo prueba: cómo preparar y tomar el suero (según el envase, en poquitos) y anotar que no se tolera.
- **Falta:** la referencia de 2 litros.
- **Por qué:** confirmación y sin programar.

### 3.7 Medicamentos y cuidados

- **Pide:** anotar paracetamol (presentación, dosis, hora y total en 24 horas), avisar si se repite en antigripales o hay mal del hígado; tratar el metamizol según la norma sin igualarlo a los antiinflamatorios; no mandar a suspender tratamientos propios.
- **Ya está:** en las dos, las advertencias, el metamizol y los cuidados en casa. Desde el 01/01 también en las dos: registro de cada remedio con hora y mg, total de paracetamol en 24 horas, aviso si puede estar repetido en un antigripal o hay mal del hígado y «si ya tomas un remedio recetado, pregunta antes de dejarlo».
- **Falta:** la presentación del paracetamol y que un médico apruebe el aviso de tope (ver 4.6).
- **Por qué:** confirmación.

### 3.8 Leptospirosis

- **Pide:** preguntar por más exposiciones; con fiebre y exposición, evaluación el mismo día; con piel amarilla, falta de aire, sangrado, confusión o poca orina, derivar ya; no confirmar ni descartar por síntomas.
- **Ya está (en las dos):** cuatro preguntas (agua o barro, ratas, dolor de piernas o espalda, ojos rojos), el consejo de contarlo al médico o ir a un centro de salud y, con piel u ojos amarillos, «ve al hospital ahora».
- **Falta:** las exposiciones que faltan, las otras señales para derivar ya dentro de esa pantalla y otras causas como malaria.
- **Por qué:** confirmación.

### 3.9 Mosquitos

- **Pide:** cada semana vaciar y refregar los recipientes por dentro, tapar tanques, botar lo inservible, proteger al enfermo y a la familia también de día y explicar que cambiar el agua no quita los huevos.
- **Ya está (en las dos):** en Ayuda e información y en la lámina, con el aviso de botar el agua en la tierra.
- **Falta:** aprobación del texto.
- **Por qué:** confirmación.

### 3.10 Cifras de aviso

| Lo que pide | Estado |
| --- | --- |
| Presión máxima menor de 90, cifras juntas (20 o menos) o llenado capilar de más de 2 s: ir ya | En las dos, con la nota de que falta que un médico lo apruebe |
| En niños, usar cifras por edad | Falta (confirmación) |
| Sin edad anotada, preguntarla sin demorar el aviso | Parcial: avisa igual, no la pregunta (sin programar) |
| Orina bajo 0,5 mL/kg/h sostenida: ir ya | Falta (confirmación) |
| Orina rojiza: ir ya | En las dos; se queda hasta anotar la atención y responder No a las ocho preguntas; el panel la marca |
| Orina marrón que sigue: valorar el mismo día | Solo en el panel |
| Hematocrito que sube: ver hoy; si sigue subiendo, ir ya | Sin aviso al paciente; si sigue subiendo, sale en el resumen para el médico y en el panel de prueba |
| Subida seguida medida con 6 h de diferencia | Se usa en el resumen y en el panel de prueba (confirmar si se entendió bien) |
| Plaquetas y leucocitos como tendencia, sin clasificar por una cifra | En las dos: gráfico de plaquetas y lista de leucocitos |
| TGO o TGP de 1000 o más: ir ya | En las dos y en el panel, con la nota de que falta que un médico lo apruebe |
| Pulso según la edad | La app no avisa por pulso |

### 3.11 Horas sin fiebre

- **Pide:** 48 horas sin fiebre y sin remedios no bastan solas. Contar las horas, mostrar «continúa vigilando» y nunca declarar solo que pasó el peligro.
- **Ya está:** en las dos, la app nunca dice que pasó el peligro. Solo prueba: el texto de las 48 horas, el contador de horas sin fiebre ni remedios y «no se sabe cuántas horas llevas sin fiebre» cuando faltan datos.
- **Falta:** pasarlo a producción.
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
- **Ya está:** en las dos, reconoce los antiinflamatorios y corticoides más usados y algunas marcas (desde el 01/01/2027 también flurbiprofeno, sulindaco, diflunisal, tolmetina, nabumetona y subsalicilato de bismuto), y se puede marcar que se toman anticoagulantes. Solo prueba: aviso de paracetamol posiblemente repetido.
- **Falta:** reconocer combinaciones por principio activo y validar la lista.
- **Por qué:** confirmación, y validar la lista con farmacología.

### 3.15 Reglas y avisos que faltan

| Lo que pide | Estado |
| --- | --- |
| Aviso inmediato al anotar una cifra o hallazgo grave | En las dos para las señales de alarma, las 6 horas sin orinar, la piel amarilla, la presión, el llenado, la orina rojiza y la TGO o TGP; el hematocrito y la tolerancia de líquidos, solo prueba |
| Revisión diaria de señales | Parcial: el botón existe, no hay tarea diaria (sin programar) |
| Contador de horas sin fiebre | Solo prueba |
| Recordatorio de controles | En las dos |
| Anotar tolerancia de líquidos | Solo prueba |
| Camas a la vista con su fecha y camino al lugar | En las dos |
| No decir «bajo riesgo» con datos incompletos | En las dos: no lo dice |
| Botón de emergencia, atención anotada y varios pacientes | En las dos |
| Manejo seguro de los datos | Parcial: quedan en el celular salvo que la persona acepte enviar; falta registro y consulta legal |
| Lista contra el mosquito | En las dos |
| Validar reglas, privacidad, accesibilidad y desempeño antes del uso clínico | Falta (institución) |

## 4. Respuesta a las dudas (01/01)

Respondió por fases: reglas, datos e instituciones. Es la opinión de un médico, no una validación formal. El 01/01/2027 se publicó lo que confirma o da con claridad (ver 4.6); sigue marcado como sin validar.

Su recomendación final: lanzar primero una versión beta en la que los datos solo se queden en el celular, garantizar esa privacidad a cada usuario y, en paralelo, conversar con una autoridad que ayude a implementarla en una institución. El aviso de validación pendiente se mantiene.

### 4.1 Lo que confirma

- Fiebre desde 38,0 °C, anotando dónde se midió y la hora.
- Vómitos: 3 o más en una hora o 4 o más en seis, sin esperar si no retiene líquidos.
- Seis horas sin orinar: evaluación inmediata. Separar no orinar, no medir y no anotar.
- Presión con cifras juntas (20 o menos), llenado capilar de más de 2 s y TGO o TGP desde 1000.
- Hematocrito por su tendencia.
- Torniquete solo para personal de salud y sin usarlo como criterio de gravedad.
- La app nunca da el alta ni asume que pasó el peligro.
- Los grupos de riesgo que la app ya pregunta.
- Los cinco antiinflamatorios que pide sumar ya se reconocen. Los anticoagulantes y antiagregantes que nombra también.
- No dar una dosis de lejía para la casa.
- El orden del panel y los seis textos educativos, con las precisiones de abajo.
- Datos en el celular por defecto, reporte sin identificadores y poder dejar de compartir.

### 4.2 Lo que cambia algo que ya existe

| Lo que pide | Hoy en la app |
| --- | --- |
| Anticoagulantes y antiagregantes: evaluación médica prioritaria | Solo suman un factor de riesgo |
| Un aviso grave sigue hasta anotar la atención y volver a evaluar; si hay síntomas, se mantiene | Se cierra con una atención seguida de las ocho preguntas en No, en las dos (01/01) |
| Separar emergencias de signos de alarma | Una sola pantalla roja «Ve al hospital» |
| Leptospirosis: exposición del último mes, inundaciones y orina de animales; ir al hospital también si cuesta respirar u orina mucho menos | Pregunta por «las últimas semanas»; en esa pantalla solo la piel u ojos amarillos mandan al hospital |
| Floreros y bebederos cada tres días | «Cada semana» |
| El agua puede ir a tierra seca; no prohibir siempre el desagüe | «Bota esa agua en la tierra, no en el desagüe» |

### 4.3 Lo nuevo

**Con regla clara, para proponer primero en prueba**

- Menores de tres meses con 38 °C o más: evaluación inmediata.
- Preguntar por convulsiones, confusión intensa e hinchazón repentina de la barriga.
- Sobre el sangrado: dónde, cuánto, si sigue y si hay mareo, desmayo, debilidad o palidez. El grave es emergencia.
- Paracetamol: aviso al llegar a 3 g en 24 horas en adultos de más de 50 kg sin factores de riesgo y a 60 mg/kg en niños, sumando todos los productos. La norma nacional permite hasta 4 g y 75 mg/kg. Sin cálculo automático en menores de tres meses ni con contraindicaciones.
- Suero casero: 1 litro de agua limpia, 6 cucharaditas rasas de azúcar y media de sal; desechar a las 24 horas. A los sobres no se les añade nada.
- Líquidos en adultos sin contraindicaciones: 2 a 3 litros al día en total, como referencia.
- Plan diario: signos cada 4 a 6 horas despierto, temperatura tres veces al día, anotar cada toma, orina y remedio, y control médico diario.
- En lactantes, pedir la fecha de nacimiento y calcular los meses.
- Orina por kilo y hora: 0,5 a 1 en adultos; 1 en niños grandes y 1,5 a 2 en pequeños como referencia de recuperación.

**Sin regla clínica**

- Avisos en la pantalla bloqueada que no digan nada médico.
- Una sección que diga qué datos se comparten, con quién y cómo dejar de compartir o borrar.
- Advertir que la lejía nunca se mezcla con otros productos.
- Probar las reglas con casos simulados.

**Con servidor, institución o abogado**

- Panel con cuenta por profesional, códigos temporales que se pueden anular, cifrado y registro de accesos.
- Auditoría de seguridad y revisión legal antes de usar el panel con pacientes reales.
- Alianza (universidad, DIRIS, DIRESA o establecimiento), comité, piloto, protocolo de respuesta, financiamiento, conexión con sistemas de salud y comité de ética.

### 4.4 Lo que sigue sin respuesta

- Cuántas horas deben separar dos hematocritos.
- Quién puede cerrar un aviso grave: el paciente o un profesional.
- Qué remedios no reinician el conteo sin fiebre y cuántas anotaciones bastan.
- Las cifras de presión por edad en niños.
- Orina rojiza: antes pidió ir al hospital y ahora dice que el color solo orienta.
- La lámina y el permiso por escrito para nombrarlo en los créditos.

### 4.5 Qué salía del celular al recibir la respuesta

**Producción**

- Ninguna ficha ni anotación va a un servidor de la app. El panel está cerrado y la app no ofrece compartir con él.
- Si se activan las notificaciones: la dirección de envío del navegador, las horas y la fecha de fin. La notificación dice «Vigía Dengue» en la pantalla.
- Mapa: OpenStreetMap ve la zona que se mira. «Cómo llegar» abre Google Maps con el destino.
- Dictado «Hablar»: el navegador puede enviar el audio fuera; la app lo avisa.
- Cuando la persona toca compartir, WhatsApp o copiar, el resumen va a donde elija. El recordatorio de calendario lleva el nombre de la app.
- Como cualquier web, Cloudflare ve la dirección de internet.

**Solo prueba, con datos inventados**

- Reporte anónimo: distrito, semana, rango de edad, día de enfermedad y si hubo alarma.
- Panel de prueba: la ficha y las anotaciones completas.

### 4.6 Qué se hizo con esta respuesta (01/01)

**En la prueba y en la app publicada**

- La notificación y el calendario ya no dicen «Dengue», y la pantalla de privacidad lista qué sale del celular y cómo dejar de compartir o borrar.
- Remedios que aclaran la sangre: «Que te vea un médico hoy».
- Menores de tres meses con 38 °C o más: al hospital ahora.
- Convulsiones, confusión intensa y barriga hinchada de golpe: en la ayuda de dos preguntas de alarma, sin cambiar el número de preguntas.
- Sangrado que no para o con mareo, desmayo, debilidad o palidez: emergencia, llamar al 106.
- Leptospirosis: último mes, inundación y orina de animales; ir al hospital también si cuesta respirar u orina menos.
- Floreros y bebederos cada tres días; agua en tierra seca; lejía nunca mezclada.
- Plan diario de cuidado, suero de sobre sin añadidos y desechar a las 24 horas, referencia de 2 a 3 litros en adultos y de orina en niños.

**Solo en la prueba**

- Aviso de paracetamol a 3 g en adultos de más de 50 kg y a 60 mg/kg en niños. No se calcula en adultos de 50 kg o menos, porque no dio cifra para ellos.
- Receta de suero casero, por el riesgo de medir mal.
- El hematocrito por tendencia y los avisos graves que no se van solos, porque dependen de dos preguntas sin respuesta (4.4).

**Después, solo en la prueba (01/01, tarde)**

- «No dejes un remedio recetado sin preguntar a tu médico», también junto al aviso de antiinflamatorios (por la aspirina recetada).
- La toma de temperatura pregunta si tomó algo para la fiebre; en la prueba, esa toma reinicia la cuenta de horas.
- Nota: en la axila puede salir más baja que la real.
- El recuadro «Por confirmar con un médico» ya usa la referencia de orina de la NTS 211 y deja para el personal de salud los signos que indicó.
- Fecha de nacimiento para menores de 2 años; los meses se calculan solos. La fecha no se envía al panel del médico.
- El resumen para el médico (texto y hoja) empieza con lo importante: avisos, remedios y, en la prueba, horas desde la última fiebre.

**Publicado en las dos versiones (01/01, tarde)**

- Paracetamol, suero casero, horas sin fiebre, «Lo de hoy», resumen con lo importante primero y «Avisar a mi familia», marcados como sin aprobar cuando son reglas médicas.
- Donde el tope de paracetamol no aplica o la suma está incompleta, la app no da cifra.
- El aviso de lo grave anterior se quita solo con una atención y, después, las ocho preguntas en No.
- El hematocrito ya no avisa al paciente: queda en el resumen para el médico.

**Sin hacer**

- Separar emergencias de signos de alarma en dos pantallas: es un cambio de diseño por decidir.
- Lo de 4.4 y lo que necesita servidor, institución o abogado.

## Lo demás que espera una respuesta médica

Los textos de la app que dicen «Falta que un médico apruebe» y el apartado «Por confirmar con un médico» de la pestaña «Para el médico». El detalle de cada regla está en [la hoja de reglas](reglas-revision-medica.md).
