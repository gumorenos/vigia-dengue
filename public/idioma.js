/* Inglés como segundo idioma. El español es el original: aquí solo se traduce lo
   que ya está en pantalla. El resumen para el médico, la hoja impresa y el panel
   del médico quedan en español. La traducción está pendiente de revisión. */
(function (raiz) {
  'use strict';
  const CLAVE = 'vigia-dengue:idioma';
  let actual = 'es';
  try { if (localStorage.getItem(CLAVE) === 'en') actual = 'en'; } catch (e) { /* sin almacenamiento */ }

  const EXACTO = {
    'Responsable de los datos:': 'Data controller:',
    ', correo': ', email',
    'Tus derechos:': 'Your rights:',
    'puedes pedir ver, corregir, borrar o llevarte tus datos, u oponerte a que se usen, escribiendo a ese correo. Si no te responden, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales.': 'you can ask to see, correct, delete or take your data, or object to its use, by writing to that email. If you get no answer, you can complain to Peru’s National Data Protection Authority.',
    'Borrar tus datos:': 'Deleting your data:',
    'apaga las notificaciones o deja de compartir, con internet, y se borran del servidor.': 'turn notifications off or stop sharing, while online, and it is deleted from the server.',
    'la ley te deja pedir ver, corregir o borrar tus datos. La app todavía no publica a quién escribir. Puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales.': 'the law lets you ask to see, correct or delete your data. The app does not yet publish who to write to. You can complain to Peru’s National Data Protection Authority.',
    'Es una prueba: todavía no está definido quién recibe los datos.': 'This is a test: who receives the data is not yet defined.',
    'Soy médico': 'I am a doctor', 'Panel del consultorio': 'Clinic panel',
    'Leer el aviso de datos': 'Read the data notice',
    'Es tu decisión:': 'It is your choice:',
    'si no aceptas, la app funciona igual.': 'if you do not agree, the app works the same.',
    'No es en vivo:': 'Not live:',
    'enviar no avisa a nadie y nadie lo mira al momento. Con una señal de alarma, ve al hospital.': 'sending alerts no one and no one watches it in real time. With a warning sign, go to hospital.',
    'Quién lo ve:': 'Who sees it:',
    'el consultorio que te dio el código, y el responsable de la app, que cuida el servidor.': 'the clinic that gave you the code, and the person in charge of the app, who looks after the server.',
    'Dónde se guarda:': 'Where it is kept:',
    'en un servidor de Cloudflare, fuera del Perú.': 'on a Cloudflare server outside Peru.',
    'Hasta cuándo:': 'How long:',
    'hasta que dejes de compartir o el consultorio borre tu ficha.': 'until you stop sharing or the clinic deletes your record.',
    'Leí esto y acepto. Si la persona tiene menos de 14 años, acepto como su padre, madre o apoderado.': 'I have read this and I agree. If the person is under 14, I agree as their parent or guardian.',
    'Marca la casilla para aceptar.': 'Tick the box to agree.',
    'Para las notificaciones, un servidor fuera del Perú guarda solo las horas y un código de este celular. No guarda tu nombre ni lo que anotas.': 'For notifications, a server outside Peru keeps only the times and a code for this phone. It does not keep your name or what you log.',
    'para mandarte el aviso a la hora que elijas.': 'to send you the reminder at the time you choose.',
    'hasta que apagues las notificaciones o terminen los días.': 'until you turn notifications off or the days end.',
    'Acepto que se guarden las horas y un código de este celular para avisarme': 'I agree that the times and a code for this phone are kept to send me reminders',
    'Marca la casilla para activar las notificaciones.': 'Tick the box to turn notifications on.',
    'La notificación llega aunque la app esté cerrada, pero necesita internet y puede demorar.': 'The notification arrives even with the app closed, but it needs internet and can be late.',
    'Si compartes con tu médico, la ficha y las anotaciones, que son datos de salud, se guardan en un servidor fuera del Perú. Las ve el consultorio que te dio el código, hasta que dejes de compartir o borre tu ficha.': 'If you share with your doctor, your profile and entries, which are health data, are kept on a server outside Peru. The clinic that gave you the code sees them, until you stop sharing or it deletes your record.',
    'Menores:': 'Children:',
    'si la persona tiene menos de 14 años, acepta su padre, madre o apoderado.': 'if the person is under 14, a parent or guardian agrees.',
    'Texto en borrador. Falta revisarlo con un especialista.': 'Draft text. A specialist still has to review it.',
    'tu médico': 'your doctor',
    'Tu médico': 'Your doctor',
    'Guardar hoja de cálculo (CSV)': 'Save spreadsheet (CSV)',
    'Por un dato que anotaste. No esperes tu cita.': 'Because of something you logged. Do not wait for your appointment.',
    'Con menos de 90 de presión máxima, ve al hospital ahora.': 'With a top pressure under 90, go to hospital now.',
    'Las dos cifras están muy juntas (20 o menos de diferencia). Ve al hospital ahora.': 'The two numbers are very close (20 or less apart). Go to hospital now.',
    'Si el color tarda más de 2 segundos en volver, ve al hospital ahora.': 'If the colour takes more than 2 seconds to return, go to hospital now.',
    'Anotaste orina rojiza': 'You logged reddish urine', 'Puede ser sangre. Ve al hospital ahora.': 'It may be blood. Go to hospital now.',
    'Muestra este análisis a tu médico hoy. Si no puedes, ve al hospital.': 'Show this test to your doctor today. If you cannot, go to hospital.',
    'Que se vaya la fiebre no basta. Para dar de alta, la OPS pide, entre otras cosas, 48 horas sin fiebre y sin remedios para la fiebre. Lo decide tu médico.': 'The fever going away is not enough. To discharge, PAHO asks for, among other things, 48 hours with no fever and no fever medicine. Your doctor decides.',
    'Paracetamol solo si tu médico te lo dijo. Con dengue no tomes ibuprofeno, aspirina ni otros antiinflamatorios. Si ya tomas un remedio recetado, pregunta antes de dejarlo.': 'Paracetamol only if your doctor told you to. With dengue, do not take ibuprofen, aspirin or other anti-inflammatories. If you already take a prescribed medicine, ask before stopping it.',
    'Azúcar alta (diabetes)': 'Diabetes',
    'Presión alta': 'High blood pressure',
    'Embarazada': 'Pregnant',
    'Para el médico': 'For the doctor',
    'Por días': 'By day',
    '¿Qué quieres anotar?': 'What do you want to log?',
    '¿Fuiste a un control?': 'Did you go to a check-up?',
    'Del control': 'From your check-up',
    'Dictar': 'Dictate', 'o escribir': 'or type',
    'Escuchar': 'Listen',
    'Qué te dijeron': 'What you were told', 'Si te atendieron y tu próximo control': 'Whether you were seen and your next check-up',
    '¿Te atendieron?': 'Were you seen?', '¿Dónde fuiste?': 'Where did you go?', '¿Qué te dijeron que hagas?': 'What were you told to do?',
    '¿Cuándo vuelves? Solo si te dieron fecha': 'When do you go back? Only if you were given a date',
    'Esto no quita ningún aviso ni avisa a nadie. Si tienes una señal de alarma, ve al hospital, aunque ya te hayan atendido.': 'This removes no warning and notifies nobody. If you have a warning sign, go to hospital, even if you have already been seen.',
    'Marca si te atendieron: Sí o No.': 'Mark whether you were seen: Yes or No.', 'El próximo control no puede ser antes de ese día.': 'The next check-up cannot be before that day.',
    'Hoy te toca volver a control.': 'Your check-up is today.', 'Atención en un servicio de salud': 'Care at a health service',
    'Anota qué te dijeron, tu presión o tus análisis': 'Log what you were told, your blood pressure or lab results',
    'Llena solo lo que tengas. No lo necesitas para revisar las señales de alarma.': 'Fill in only what you have. You do not need it to check the warning signs.',
    'Salir': 'Exit',
    'Avisos para no olvidar': 'Reminders',
    'Copia de tus datos': 'Copy of your data',
    'Poner la app en el celular': 'Put the app on your phone',
    '¿Quién ve tus datos?': 'Who sees your data?',
    // Comentarios del médico, atribución y reporte anónimo
    'Lo más peligroso suele empezar cuando baja la fiebre, entre el día 3 y el 7. Que se vaya la fiebre no quiere decir que ya pasó el peligro.': "The most dangerous part often starts when the fever drops, between day 3 and day 7. The fever going away does not mean the danger is over.",
    'Cuida a tu casa desde ya: mosquitero de día y de noche, repelente para ti y tu familia, y sin agua estancada.': 'Protect your home now: a mosquito net day and night, repellent for you and your family, and no standing water.',
    'Mejor toma suero oral, la cantidad que te diga tu médico.': 'Prefer oral rehydration salts, in the amount your doctor advises.',
    'Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes qué y cuánto tomar.': 'If you have diabetes, high blood pressure, heart or kidney disease, or are pregnant, ask first what to drink and how much.',
    'Para la fiebre también ayudan los paños de agua tibia y la ropa delgada.': 'Lukewarm cloths and light clothing also help with fever.',
    'Usa mosquitero, de día y de noche, y repelente; también tu familia.': 'Use a mosquito net, day and night, and repellent; your family too.',
    'Con una sola señal de alarma, ve al hospital ya. No esperes a que confirmen que es dengue.': 'With even one warning sign, go to hospital at once, without waiting for dengue to be confirmed.',
    'Con una sola, ve al hospital. No esperes a que confirmen que es dengue.': 'With even one, go to hospital, without waiting for dengue to be confirmed.',
    'Mejor toma suero oral, la cantidad que te diga tu médico. Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes qué y cuánto tomar. Descansa y anota cada vez que orines.': 'Prefer oral rehydration salts, in the amount your doctor advises. If you have diabetes, high blood pressure, heart or kidney disease, or are pregnant, ask first what to drink and how much. Rest and log every time you urinate.',
    'Vacía o tapa los baldes y tanques con agua. Cambia seguido el agua de floreros y animales. El enfermo y su familia deben usar mosquitero y repelente, de día y de noche, desde que crean que es dengue, para no contagiar a otros.': "Empty or cover buckets and tanks with water. Change the water in vases and pet bowls often. The sick person and family should use a mosquito net and repellent, day and night, as soon as they think it is dengue.",
    'Con señal de alarma: hospitales cerca': 'With a warning sign: hospitals nearby',
    'Camas de dengue que reporta el Minsa': 'Dengue beds reported by the Health Ministry',
    '. Las cifras pueden no estar al día. No esperes ni dejes de ir por lo que digan.': '. The figures may be out of date. Do not wait, or stay away, because of what they say.',
    'Es suero oral (sales para rehidratar)': 'These are oral rehydration salts',
    'Con un toque queda anotado. Mejor suero oral. Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes a tu médico.': 'One tap logs it. Prefer oral rehydration salts. If you have diabetes, high blood pressure, heart or kidney problems, or are pregnant, ask your doctor first.',
    'Anotaste una señal de alarma. No esperes tu cita ni que confirmen que es dengue.': 'You logged a warning sign. Do not wait for your next check-up or for dengue to be confirmed.',
    'Vigía Dengue es un proyecto gratuito para la comunidad, hecho por Gustavo MS.': 'Vigía Dengue is a free project for the community, made by Gustavo MS.',
    'Inspirada en la cartilla de seguimiento del Dr. Juan C. Celis Salinas.': 'Inspired by the dengue follow-up card of Dr. Juan C. Celis Salinas.',
    'Reporte anónimo': 'Anonymous report',
    'Para ver dónde hay más dengue': 'To see where there is more dengue',
    'Ayuda a ver dónde hay más dengue. Es opcional.': 'Help show where there is more dengue. It is optional.',
    'Con los datos de ejemplo no se envía nada.': 'Nothing is sent with sample data.',
    'Faltan la edad o la fecha en que empezaron los síntomas.': 'Age or symptom start date is missing.',
    'Se envía solo esto': 'Only this is sent',
    'Departamento y distrito': 'Region and district',
    'Departamento': 'Region',
    'Distrito': 'District',
    'No se envían tu nombre, DNI, teléfono ni ubicación. La app no guarda tu dirección de internet con el reporte.': 'Your name, ID number, phone and location are not sent. The app does not store your internet address with the report.',
    'Enviar reporte anónimo': 'Send anonymous report',
    'Elige el departamento y el distrito.': 'Choose the region and district.',
    'Esto es una prueba.': 'This is a test.',
    'Usa datos inventados. Cualquiera con la dirección de esta página puede ver lo que llega.': 'Use made-up data. Anyone with the address of this page can see what arrives.',
    'Ver lo que llegó': 'See what arrived',
    'Reporte enviado. Gracias.': 'Report sent. Thank you.',
    'No hay conexión. Inténtalo de nuevo.': 'No connection. Try again.',
    'No se pudo enviar el reporte.': 'The report could not be sent.',
    'Antes de enviar': 'Before you send',
    'Sirve para contar en qué distritos hay más dengue. Si no lo envías, la app funciona igual.': 'It helps count which districts have more dengue. If you do not send it, the app works the same.',
    'Se guarda fuera del Perú. Como no lleva tu nombre, después no se puede buscar ni borrar.': 'It is stored outside Peru. It does not carry your name, so it cannot be found or deleted later.',
    'Para frenar envíos repetidos, se guarda una marca de tu conexión que sirve solo por ese día.': 'To stop repeated reports, a mark of your connection is kept that only works for that day.',
    'Acepto enviar estos datos': 'I agree to send this data',
    'Marca que aceptas enviar estos datos.': 'Check that you agree to send this data.',
    'Hoy ya se enviaron muchos reportes desde tu conexión. Prueba mañana.': 'Too many reports were sent from your connection today. Try tomorrow.',
    'El reporte anónimo solo se envía cuando tocas «Enviar», y no lleva tu nombre.': 'The anonymous report is sent only when you tap "Send", and does not include your name.',
    'Hay una versión nueva.': 'There is a new version.', 'Actualizar': 'Update', 'Modo noche': 'Night mode', 'Letra grande': 'Large text',
    // General
    'Hoy': 'Today', 'Resumen': 'Summary', 'Más': 'More', 'Secciones': 'Sections', 'Volver': 'Back', 'Cancelar': 'Cancel', 'Guardar': 'Save', 'Borrar': 'Delete', 'Cerrar': 'Close', 'Listo': 'Done', 'Sí': 'Yes', 'No': 'No',
    'Toca otra vez para confirmar': 'Tap again to confirm', 'Deshacer': 'Undo', 'Anotado': 'Saved', 'Anotar': 'Add', 'Sin datos': 'No data', 'Sin dato': 'No data',
    'La app aún no está aprobada por médicos. No reemplaza al médico. Con una señal de alarma, ve al centro de salud u hospital, o llama al': 'Not validated by a doctor and does not replace one. With warning signs, go to a health facility or call',
    'Hoy.': 'Today.', 'Tienes fiebre.': 'You have a fever.', 'La fiebre bajó.': 'The fever went down.', 'Sin fiebre hoy.': 'No fever today.', 'Ve al hospital.': 'Go to hospital.',
    'Todavía no pasó: ahora hay que cuidarse más.': 'It is not over: now watch more closely.',
    'Revisa la temperatura.': 'Check the temperature.', 'Revisa la temperatura': 'Check the temperature', 'Anotar de nuevo': 'Enter it again',
    'Si te sientes mal, ve al hospital sin esperar.': 'If you feel unwell, go to hospital without waiting.',
    'Sin fiebre hoy. Sigue vigilando': 'No fever today. Keep watching', 'Ya tuviste fiebre. El peligro suele llegar cuando se va.': "You already had a fever. The danger often comes when it goes away.",
    'Desmarca lo que esté mal.': 'Uncheck whatever is wrong.', 'Anotado. Revisa la temperatura y la fiebre': 'Saved. Check the temperature and the fever',
    'Si pasa eso, ve al hospital sin esperar.': 'If that is happening, go to hospital without waiting.', 'Sí, hay esa señal': 'Yes, that sign is there',
    'Revisa: respondiste Sí a una señal que no quedó en la lista.': 'Check: you answered Yes to a sign that was not kept in the list.',
    'hoy': 'today', 'Fiebre': 'Fever', 'Crítica': 'Critical', 'Recuperación': 'Recovery', 'Anota la temperatura para ver la curva.': 'Log your temperature to see the curve.',
    'Desliza para ajustar': 'Swipe to adjust', 'Escribir el número': 'Type the number',
    'Líquidos de hoy:': "Today's fluids:", 'Salir sin guardar': 'Exit without saving', 'Compartir no avisa a nadie al instante.': 'Sharing does not alert anyone instantly.',
    'Datos de ejemplo': 'Sample data', 'Quitar el ejemplo': 'Remove sample', 'Paciente de ejemplo': 'Sample patient',
    'Este navegador no está guardando los datos.': 'This browser is not saving your data.',
    'No se pudieron abrir unos datos de antes. Quedaron guardados aparte.': 'Some previously saved data could not be read. It was set aside in this browser.',
    // Bienvenida
    'Cuida el dengue en casa': 'Follow dengue at home',
    'Anota rápido, revisa las señales de alarma y muéstrale todo a tu médico.': "Log fast, check the warning signs and show it all to your doctor.",
    'Tu médico te invitó a compartir. Primero anota lo básico; después te pedirá permiso.': 'Your doctor invited you to share. First enter the basics; then you will be asked for permission.',
    'Empezar': 'Start', 'Ver un ejemplo': 'See an example', 'Ya tengo una copia': "I already have a copy",
    'No dice qué tienes. Tus datos quedan en este celular.': 'It does not diagnose. Your data stays on this phone.',
    'Si tienes mucho dolor de barriga, vómitos que no paran, sangrado, mucho sueño o mal genio, mareo o desmayo, falta de aire, orinas muy poco o tienes manos o pies fríos, ve al hospital.': 'With strong belly pain, nonstop vomiting, bleeding, unusual sleepiness or irritability, dizziness or fainting, shortness of breath, very little urine or cold hands or feet, go to hospital.',
    // Hoy
    'Falta el día en que empezaste a sentirte mal.': 'The date symptoms started is missing.', 'Completar la ficha': 'Complete the profile',
    'La app llega hasta el día 10. Habla con tu médico.': "The app goes up to day 10. Talk to your doctor.",
    'Acude al hospital': 'Go to hospital', 'Anotaste una señal de alarma. No esperes tu cita.': "You logged a warning sign. Do not wait for your appointment.",
    'Falta anotar si tienes fiebre hoy': 'Log whether you have a fever today', 'Anótalo aunque no tengas termómetro.': 'Log it even if you have no thermometer.',
    'Tienes fiebre hoy': 'You have a fever today', 'Sigue anotando y revisa las señales de alarma.': 'Keep logging and check the warning signs.',
    'La fiebre bajó. Vigila de cerca': 'The fever went down. Watch closely', 'El peligro suele llegar cuando se va la fiebre.': "The danger often comes when the fever goes away.",
    'Hoy anotaste que no tienes fiebre': 'You logged no fever today', 'Sigue revisando las señales de alarma.': 'Keep checking the warning signs.',
    'Hoy todavía no revisaste las señales de alarma.': 'You have not checked the warning signs today.',
    'Ver qué hacer': 'See what to do', 'Revisar otra vez': 'Check again', 'Revisar señales de alarma': 'Check warning signs', 'Tengo una señal de alarma': 'I have a warning sign', 'Ver ahora': 'View now',
    'Si orinaste, anótalo. Si no has orinado en más de 6 horas, habla con tu médico o ve al hospital.': 'If you urinated, log it. If you have not urinated in over 6 hours, contact your doctor or go to hospital.',
    'Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa.': 'Pending medical validation. Source: Peru Ministry of Health standard NTS 211.',
    'Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa y guía de la OPS.': 'Pending medical validation. Source: NTS 211 (Peru) and PAHO guide.',
    'Falta que un médico apruebe esto.': 'Pending medical validation.',
    'Dictar o escribir': 'Dictate or type', 'Temperatura': 'Temperature', 'Orina': 'Urine', 'Pulso y presión': 'Pulse and pressure', 'Análisis': 'Lab tests',
    'Con fiebre': 'Fever', 'Sin fiebre': 'No fever', 'Sin medir': 'Not measured',
    'Falta tu peso (en Datos del paciente) para calcular la orina por hora.': "Your weight is missing (under Patient details) to work out urine per hour.",
    'Líquidos de hoy': 'Fluids today', 'Llegaste a la meta que indicó tu médico.': 'You reached the goal your doctor set.', '+ 1 vaso': '+ 1 glass',
    'Revisa tus medicamentos hoy': 'Check your medicines today',
    'Pregunta antes de tomar metamizol': 'Ask before taking metamizole',
    'Anotaste metamizol (dipirona). Con dengue no se pone en inyección, y las pastillas solo si un médico te revisa.': 'You logged metamizole (dipyrone). With dengue, injections are contraindicated and pills only after a medical evaluation.',
    'Cuidados en casa': 'Home care', 'Toma líquidos según la indicación médica.': 'Drink fluids as your doctor advised.', 'Descansa.': 'Rest.', 'Paracetamol solo si tu médico te lo dijo.': 'Paracetamol only if your doctor advised it.',
    'Evita aspirina, ibuprofeno, naproxeno, diclofenaco, prednisona y dexametasona.': 'Avoid aspirin, ibuprofen, naproxen, diclofenac, prednisone and dexamethasone.',
    'No tomes metamizol (dipirona) si un médico no te ha revisado.': 'Do not take metamizole (dipyrone) without a medical evaluation.',
    'Debes orinar al menos cada 6 horas. Si no, habla con tu médico.': 'Urinate at least every 6 hours; if not, seek advice.', 'Ve a tus citas de control.': 'Attend your scheduled check-ups.',
    'Si aparecen signos de alarma, acude de inmediato al hospital.': 'If warning signs appear, go to hospital immediately.',
    'Ve a un centro de salud': 'Go to a health facility',
    'Con dengue hay que evitar antiinflamatorios y corticoides.': 'With dengue, avoid anti-inflammatories and corticosteroids.',
    'Pasar más de 6 horas sin orinar es un aviso. Habla con tu médico o ve al hospital.': 'More than 6 hours without urinating needs attention. Contact your doctor or go to hospital.',
    'Todavía no anotaste ninguna orina': 'You have not logged any urine yet', 'Si llevas más de 6 horas sin orinar, habla con tu médico o ve al hospital.': 'If you have not urinated in over 6 hours, contact your doctor or go to hospital.',
    'Más cuidado': 'Take care',
    'Días 3 al 7: más cuidado, sobre todo si baja la fiebre. No son fijos: vigila siempre.': "Days 3 to 7: take more care, above all if the fever drops. These days are not fixed: keep watching.",
    'En amarillo, los días 3 al 7: más cuidado. No son días fijos.': 'In yellow, days 3 to 7: take more care. These days are not fixed.',
    'Temperatura por día de enfermedad. En amarillo, los días 3 al 7: más cuidado.': 'Temperature by day of illness. In yellow, days 3 to 7: take more care.',
    'El peligro suele llegar cuando se va la fiebre. No siempre es el mismo día.': 'The critical phase is linked to the fever going away and does not necessarily happen on fixed days.',
    'Pueden aparecer después. Si te sientes peor, revisa otra vez o ve al hospital.': 'They can appear later. If you feel worse, check again or go to hospital.',
    'Si aparece alguna o te sientes peor, anótalo aquí y ve al hospital.': 'If one appears or you feel worse, log it here and go to hospital.', 'Estas preguntas no revisan todo: hay señales que solo ve un médico.': 'These questions do not check everything: some signs only a doctor can see.',
    'Bórrala solo si no tienes esa señal. Si dudas, ve al hospital.': 'Delete it only if you do not have the sign. If in doubt, go to hospital.',
    'Marca si tienes fiebre: Sí o No.': 'Mark whether you have a fever: Yes or No.',
    '¿Tienes algo de esto? Marca lo que sí': "Do you have any of these? Mark the ones you do", 'Obesidad': 'Obesity', 'Vive solo, lejos o sin transporte': 'Lives alone, far away or without transport',
    'La app no conoce todas las marcas. Muestra a tu médico todo lo que tomas.': 'The app does not recognise every brand. Show your doctor everything you take.',
    'Cuéntale pronto a tu médico o ve a un centro de salud.': 'Tell your doctor soon or go to a health facility.',
    'No tomes antiinflamatorios (aspirina, ibuprofeno, naproxeno, diclofenaco, ketorolaco, meloxicam) ni corticoides (prednisona, dexametasona).': 'Avoid anti-inflammatories (aspirin, ibuprofen, naproxen, diclofenac, ketorolac, meloxicam) and corticosteroids (prednisone, dexamethasone).',
    'No tomes antiinflamatorios (aspirina, ibuprofeno, naproxeno, diclofenaco, ketorolaco, meloxicam) ni corticoides (prednisona, dexametasona). Metamizol solo si un médico te revisa. No tomes remedios por tu cuenta.': 'Avoid anti-inflammatories (aspirin, ibuprofen, naproxen, diclofenac, ketorolac, meloxicam) and corticosteroids (prednisone, dexamethasone). Metamizole only if a doctor evaluates you. Do not self-medicate.',
    // Anotar
    '¿Tienes fiebre?': 'Do you have a fever?', 'Pulso': 'Pulse', 'por minuto': 'per minute', 'Presión máxima': 'Top pressure', 'Presión mínima': 'Bottom pressure', 'Llenado capilar (segundos)': 'Capillary refill (seconds)',
    'Anota solo lo que tengas.': 'Enter only what you have.', 'Hora: ahora. Cambiar': 'Time: now. Change', 'Fecha y hora': 'Date and time',
    'Hora': 'Time', 'O escribe la fecha': 'Or type the date', 'dd/mm/aaaa': 'dd/mm/yyyy', 'Elegir en el calendario': 'Pick from the calendar',
    'Revisa la fecha. Se escribe día/mes/año, por ejemplo 05/01/2027.': 'Check the date. It is written day/month/year, for example 05/01/2027.',
    // Hospitales
    'Centros de atención y unidades de dengue': 'Health facilities and dengue units', 'Ver hospitales y unidades de dengue': 'See hospitals and dengue units',
    'El más cercano a ti': 'The one nearest to you', 'Unidades de dengue más cercanas': 'Nearest dengue units', 'Unidades de dengue lejos de ti': 'Dengue units far from you', 'Otros cercanos': 'Others nearby', 'Cómo llegar': 'Directions', 'Sin teléfono registrado.': 'No phone number on record.',
    'El centro de salud Castilla (Piura) no está: el registro de Susalud lo da de baja.': 'The Castilla health centre (Piura) is not listed: the Susalud registry shows it as closed.',
    'Paracetamol solo si tu médico te lo dijo. Con dengue no tomes ibuprofeno, aspirina ni otros antiinflamatorios.': 'Paracetamol only if your doctor told you to. With dengue, do not take ibuprofen, aspirin or other anti-inflammatories.',
    'Si crees que es dengue, cuida tu casa hoy': 'If you think it is dengue, protect your home today', 'Mosquitero, de día y de noche.': 'A mosquito net, day and night.', 'Repelente para el enfermo y su familia.': 'Repellent for the patient and the family.', 'Tapa o vacía los baldes y tanques con agua.': 'Cover or empty buckets and water tanks.',
    'Tiene datos de tu salud: tú eliges a quién mandarlo. Si no marcas la casilla, no salen tu nombre ni tu teléfono, tampoco en el PDF.': 'It contains health data: you choose who gets it. If you leave the box unticked, your name and phone are left out, in the PDF too.',
    'Tiene datos de tu salud: tú eliges a quién mandarlo. Si no marcas la casilla, no salen tu nombre ni tu teléfono, tampoco en el PDF. Como es largo, por WhatsApp no salen las anotaciones más viejas.': 'It contains health data: you choose who gets it. If you leave the box unticked, your name and phone are left out, in the PDF too. Because it is long, the oldest entries do not go by WhatsApp.',
    'Se pidió la descarga del PDF. Búscalo en Descargas. Si no está, abre la app en Chrome o Safari.': 'The PDF download was requested. Look in Downloads. If it is not there, open the app in Chrome or Safari.',
    'Con señal de alarma, ve al más cercano. No esperes.': 'With a warning sign, go to the nearest one. Do not wait.',
    'Buscando dónde estás…': 'Finding where you are…',
    'No se pudo saber dónde estás. Elige tu departamento.': 'We could not find where you are. Choose your region.',
    'Tu departamento': 'Your region', 'Elige': 'Choose', 'Distrito': 'District', 'Todos': 'All',
    'Solo entre los de esta lista. La distancia es en línea recta.': 'Only among the ones on this list. Distance is in a straight line.',
    'Elegir otro lugar': 'Choose another place',
    'Usar mi ubicación (GPS)': 'Use my location (GPS)', 'No diste permiso para ver tu ubicación. Elige tu departamento.': 'You did not allow us to see your location. Choose your region.',
    'Tu ubicación no se guarda ni se envía.': 'Your location is not saved or sent.', 'Las camas cambian cada día. No esperes ni dejes de ir por lo que digan.': 'Beds change every day. Do not wait, and do not stay away because of these figures.', 'Este dato ya tiene varios días.': 'This figure is several days old.', 'Unidad de dengue (UVICLIN), según el Minsa': 'Dengue unit (UVICLIN), according to the Ministry of Health', 'Hace varios días que no se pueden revisar. Pueden haber cambiado mucho.': 'They have not been checked for several days. They may have changed a lot.', '«2 de 12» quiere decir que, de 12 camas, 2 estaban libres el día que dice.': '"2 de 12" means that 2 of 12 beds were free on the day shown.', 'Parece que estás en': 'You seem to be in', 'Provincia de': 'Province:',
    'Ver el mapa aquí': 'Show the map here', 'El mapa usa internet. Quien da el mapa puede ver la zona donde estás.': 'The map uses the internet. The map provider can see the area where you are.',
    'No se pudo abrir el mapa. Revisa tu internet.': 'The map could not be opened. Check your internet.',
    'También en tu provincia': 'Also in your province', 'No sabemos a qué distancia están.': 'We do not know how far they are.', 'Ver todos los de mi provincia': 'Show all in my province',
    'Provincia': 'Province', 'Todas': 'All', 'En tu distrito': 'In your district', 'En el resto de la provincia': 'In the rest of the province',
    'En ese distrito no hay ninguno en la lista. Estos son los de la provincia.': 'There are none on the list in that district. These are the ones in the province.',
    'En esa provincia no hay ninguno en la lista. Estos son los del departamento.': 'There are none on the list in that province. These are the ones in the region.',
    'Límites de distritos: IGN, publicados por OCHA (CC BY-IGO).': 'District boundaries: IGN, published by OCHA (CC BY-IGO).',
    'Si además abres el mapa de esa pantalla, quien da el mapa (OpenStreetMap) puede ver la zona donde estás.': 'If you also open the map on that screen, the map provider (OpenStreetMap) can see the area where you are.', 
    'Hay hospitales del Minsa, de gobiernos regionales y de EsSalud, y centros con unidad de dengue. No hay clínicas privadas. Puede faltar alguno.': 'It has Ministry of Health, regional government and EsSalud hospitals, and centres with a dengue unit. No private clinics. Some may be missing.',
    'Si pides los hospitales más cercanos, tu ubicación solo se usa en este celular. No se guarda ni se envía.': 'If you ask for the nearest hospitals, your location is only used on this phone. It is not saved or sent.',
    'Cuánto': 'How much', 'Orinó, pero no medí cuánto': 'Urinated, but I did not measure it', 'Horas desde la vez anterior': 'Hours since last time', 'Color': 'Color',
    'Transparente': 'Clear', 'Amarillo claro': 'Light yellow', 'Amarillo oscuro': 'Dark yellow', 'Marrón': 'Brown', 'Rojizo': 'Reddish',
    'Con tu peso, la app calcula para tu médico cuánto orinas por hora.': "With your weight, the app works out for your doctor how much you urinate per hour.",
    'Líquidos': 'Fluids', '½ vaso': '½ glass', '1 vaso': '1 glass', 'Botella': 'Bottle', 'Un toque lo anota.': 'One tap logs it.', 'Otra cantidad': 'Other amount', 'Anotado hoy': 'Logged today', 'Nada todavía.': 'Nothing yet.',
    'Copia los números tal como salen en tu análisis. Deja vacío lo que no salga.': "Copy the numbers just as your lab results show them. Leave blank what is not there.", 'Plaquetas (/mm³)': 'Platelets (/mm³)', 'Hematocrito (%)': 'Hematocrit (%)', 'Leucocitos (/mm³)': 'White cells (/mm³)', 'Más resultados': 'More results',
    'PCR dengue': 'Dengue PCR', 'Leptospirosis': 'Leptospirosis', 'Positivo': 'Positive', 'Negativo': 'Negative', 'No hecho': 'Not done', 'Sin evaluar': 'Not evaluated', 'Por evaluar': 'To be evaluated', 'Descartada': 'Ruled out',
    // Resumen
    'Para mostrar o enviar a tu médico': 'To show or send to your doctor', 'Para mostrar o enviar a tu médico (datos de ejemplo)': 'To show or send to your doctor (sample data)',
    'No se pudo crear el PDF. Usa Copiar.': 'The PDF could not be made. Use Copy.',
    'Enviar por WhatsApp': 'Send by WhatsApp', 'PDF': 'PDF', 'Copiar': 'Copy', 'Compartir': 'Share',
    'Incluir nombre y teléfono': 'Include name and phone', 'Anotaciones fuera de los días 1 a 10': 'Entries outside days 1 to 10',
    'Sin fecha de inicio de síntomas: estas anotaciones no tienen día': 'No symptom start date: these entries have no day',
    'Qué ver': 'What to see', 'Gráficos': 'Charts', 'Cartilla': 'Chart', 'Todo': 'All', 'Cartilla por días': 'Day-by-day chart', 'Desliza la tabla para ver los 10 días.': 'Swipe the table to see all 10 days.',
    'Por confirmar con un médico': 'To be confirmed with a doctor', 'Flujo urinario de referencia.': 'Reference urine flow.',
    'La cartilla usa 1 a 1,5 mL/kg/h en adultos. La NTS 211 del Minsa usa 0,5 a 1. La app muestra el número sin calificarlo.': 'The card uses 1 to 1.5 mL/kg/h for adults. NTS 211 uses 0.5 to 1. The app shows the number without judging it.',
    'Signos que la norma suma y la cartilla no trae:': 'Signs the standard adds that the card lacks:',
    'acumulación de líquidos, hígado agrandado y hematocrito que sube.': 'fluid build-up, enlarged liver and rising hematocrit.',
    'Resumen copiado. Pégalo en un mensaje para tu médico.': 'Summary copied. Paste it into a message to your doctor.',
    'No se pudo copiar solo. Mantén presionado el texto y cópialo.': 'Could not copy automatically. Press and hold the text and copy it.',
    'No se pudo compartir. Usa Copiar resumen.': 'Could not share. Use Copy.',
    'Todavía no hay datos.': 'No data yet.', 'No hay datos entre el día 1 y el 10. Revisa la fecha de inicio en la ficha.': 'No data between day 1 and day 10. Check the start date in the profile.',
    'Toca un punto para ver el dato.': 'Tap a point to see the value.', 'Los gráficos solo muestran lo que anotaste. No dicen si un número está bien o mal.': "Charts only show what you logged. They do not say whether a number is fine or not.",
    'Temperatura (°C)': 'Temperature (°C)', 'Plaquetas (/mm³)': 'Platelets (/mm³)',
    'Día': 'Day', 'Fecha': 'Date', 'Fiebre': 'Fever', 'Llenado capilar': 'Capillary refill', 'Presión': 'Pressure', 'Flujo (mL/kg/h)': 'Flow (mL/kg/h)', 'Líquidos (mL)': 'Fluids (mL)', 'Signo de alarma': 'Warning sign', 'Leucocitos': 'White cells', 'Plaquetas': 'Platelets', 'TGO / TGP': 'AST / ALT', 'TGO (U/L)': 'AST (U/L)', 'TGP (U/L)': 'ALT (U/L)',
    'Febril': 'Febrile', 'Crítica': 'Critical', 'Recuperación': 'Recovery',
    // Más
    'Versión de prueba: usa solo datos inventados.': 'Test version: use made-up data only.',
    'Compartir con mi médico': 'Share with my doctor', 'Con tu permiso': 'With your permission', 'Ayuda e información': 'Help and information', 'Centros de salud, SAMU y consejos': 'Health centres, ambulance and advice',
    'Preguntas de leptospirosis': 'Leptospirosis questions', 'Respondidas': 'Answered', '4 preguntas': '4 questions', 'Datos del paciente': "Patient details", 'Pacientes': 'Patients', 'Cuidar a otra persona': 'Care for someone else',
    'Recordatorios': 'Reminders', 'Copia de seguridad': 'Backup', 'Todavía no hay ninguna': 'None yet', 'Instalar en el celular': 'Install on phone', 'Ya abre sin internet': 'Works offline', 'Para usarla sin internet': 'To use it offline', 'Tus datos': 'Your data', 'Se quedan en este celular': 'It stays on this phone',
    // Ficha
    'Datos básicos': 'The basics', 'Lo demás lo puedes llenar después.': 'You can fill in the rest later.', 'Nombre': 'Name', '¿Cuándo empezaste a sentirte mal?': "When did you start feeling sick?", 'Ayer': 'Yesterday', 'Hace 2 días': '2 days ago', 'Hace 3 días': '3 days ago', 'O elige la fecha': 'Or pick the date',
    'Peso (kg)': 'Weight (kg)', 'Edad (años)': 'Age (years)', 'Ficha': 'Profile', 'Antecedentes': 'Conditions', 'Diabetes': 'Diabetes', 'Hematocrito': 'Hematocrit', 'Hipertensión': 'High blood pressure', 'Gestante': 'Pregnant', '¿Otra enfermedad?': "Any other illness?", 'Remedios que tomas': "Medicines you take",
    'Líquido al día en mL, solo si tu médico te dijo cuánto': 'Daily fluid goal in mL, only if your doctor gave you one', 'Talla (m)': 'Height (m)', 'Teléfono': 'Phone', 'Borrar este paciente y sus anotaciones': 'Delete this patient and their entries',
    'Para quien cuida a varias personas.': 'For people caring for more than one person.', 'Viendo ahora': 'Viewing now', 'Tocar para ver': 'Tap to view', 'Señal de alarma anotada': 'Warning sign logged', 'Agregar paciente': 'Add patient',
    // Recordatorios, copia, instalar, datos
    'Elige las horas y cómo quieres que te avisemos.': 'Choose the times and how you want to be reminded.',
    'Notificaciones activadas': 'Notifications are on', 'Enviar un aviso de prueba': 'Send a test reminder', 'Apagar las notificaciones': 'Turn notifications off',
    'Para recibir notificaciones, primero pon la app en la pantalla de inicio y ábrela desde ahí. Necesita iOS 16.4 o más nuevo.': 'To get notifications, first add the app to your Home Screen and open it from there. It needs iOS 16.4 or newer.', 'Cómo ponerla': 'How to add it',
    'Avisarme con notificaciones': 'Remind me with notifications', 'Guardar las horas nuevas': 'Save the new times',
    'Este navegador no permite notificaciones. Usa el calendario.': 'This browser does not allow notifications. Use the calendar.',
    'Activando las notificaciones…': 'Turning notifications on…', 'Listo. Te avisaremos aunque la app esté cerrada.': 'Done. We will remind you even with the app closed.', 'Notificaciones apagadas.': 'Notifications are off.',
    'Enviamos un aviso de prueba. Debe llegar en unos segundos.': 'We sent a test reminder. It should arrive in a few seconds.', 'No se pudo enviar el aviso de prueba. Apaga las notificaciones y actívalas otra vez.': 'The test reminder could not be sent. Turn notifications off and on again.',
    'Espera un momento e inténtalo otra vez.': 'Wait a moment and try again.', 'Espera un minuto antes de probar otra vez.': 'Wait a minute before testing again.', 'No se pudo enviar. Revisa tu internet.': 'It could not be sent. Check your internet.',
    'El celular no dejó activar las notificaciones. Actívalas en los ajustes o usa el calendario.': 'The phone did not allow notifications. Turn them on in Settings or use the calendar.', 'No se pudo activar. Revisa tu internet e inténtalo otra vez.': 'It could not be turned on. Check your internet and try again.', 'Este navegador no pudo activar las notificaciones. Usa el calendario.': 'This browser could not turn notifications on. Use the calendar.',
    'Por cuántos días': 'For how many days', 'Poner en mi calendario': "Add to my calendar",
    'Con el calendario se descarga un archivo: ábrelo con tu calendario. El aviso no lleva nombre ni datos, pero sí dice «Vigía Dengue».': 'With the calendar, a file downloads: open it with your calendar. The reminder has no name or data, but it does say “Vigía Dengue”.',
    'Usar Google Calendar': 'Use Google Calendar', 'Toca cada hora para agregarla. Si cambias las horas, guarda primero con el botón de arriba.': 'Tap each time to add it. If you change the times, save with the button above first.',
    'Archivo creado. Ábrelo con tu calendario para agregar los avisos.': 'File created. Open it with your calendar to add the reminders.',
    'Si cambias de celular o borras el navegador, se pierde todo.': 'If you clear the browser or change phones, the data is lost.', 'Guardar una copia': 'Save a backup', 'Todavía no guardaste ninguna copia. Tiene datos de salud: guárdala en un lugar seguro.': 'No backup saved yet. It contains health data: keep it somewhere safe.',
    'Traer datos de una copia': "Bring data from a copy", 'Se suman los datos de la copia. No se borra nada de este celular.': 'Restoring adds the backup. It does not delete what is already on this phone.',
    'Solo hay datos de ejemplo: no hay nada que copiar.': 'There is only sample data: nothing to back up.',
    'Instalar': 'Install', 'Queda como una app y abre sin internet.': 'It becomes an app and opens offline.', 'Ya la tienes instalada.': 'Already installed.', 'Instalar en este celular': 'Install on this phone',
    'En Chrome, abre el menú ⋮ y elige «Instalar app» o «Agregar a pantalla principal».': 'In Chrome, open the ⋮ menu and choose “Install app” or “Add to Home screen”.',
    'En Safari, toca Compartir y luego «Agregar a inicio».': 'In Safari, tap Share and then “Add to Home Screen”.',
    'Instálala antes de empezar a anotar: lo anotado en Safari no pasa solo a la app instalada (usa una copia).': 'Install it before you start logging: entries made in Safari do not move to the installed app on their own (use a backup).',
    'Ya puede abrirse sin internet.': 'It can now open offline.', 'El uso sin internet se activa cuando se abre desde su dirección web.': 'Offline use turns on when opened from its web address.',
    'Lo que anotas queda en este celular. No necesitas cuenta.': 'What you log stays on this phone, with no accounts.',
    'Si activas las notificaciones, un servidor fuera del Perú guarda solo las horas y un código de este celular, hasta que las apagas o terminan los días.': 'If you turn notifications on, a server outside Peru keeps only the times and a code for this phone, until you turn them off or the days end.',
    'Salen del celular solo si tú los envías, compartes, imprimes, copias o aceptas compartirlos con tu médico.': 'It leaves the phone only if you send, share, print or copy it, or agree to share it with your doctor.',
    'La app anota y avisa. No dice qué enfermedad tienes ni reemplaza al médico.': 'Vigía Dengue records and warns. It does not diagnose or replace a doctor.', 'Borrar todos los datos': 'Delete all data',
    // Compartir
    'Compartir no avisa a nadie al momento. Si hay una señal de alarma, ve al hospital sin esperar respuesta.': 'Sharing does not alert anyone instantly. With a warning sign, go to hospital without waiting for a reply.',
    'Enviar ahora': 'Send now', 'Dejar de compartir y borrar del consultorio': 'Stop sharing and delete from the clinic', 'Hay cambios sin enviar: se mandan cuando haya conexión.': 'Some changes are not sent yet: they go when there is a connection.',
    'Revisando la conexión…': 'Checking the connection…', 'Desde esta dirección todavía no se puede conectar con un consultorio.': 'This address cannot connect to a clinic yet.', 'Para mostrar tus datos a tu médico, usa': 'To show your data to your doctor, use',
    'Los datos de ejemplo no se comparten. Empieza con tus datos.': 'Sample data is not shared. Start with your own data.',
    'Qué se envía:': 'What is sent:', 'Para qué:': 'Why:', 'para que tu médico siga la evolución.': 'so your doctor can follow your progress.', 'Puedes retirarlo:': 'You can withdraw:', 'al dejar de compartir, se borra del consultorio lo que enviaste.': 'when you stop sharing, what you sent is deleted from the clinic.', 'Qué se queda:': 'What stays:', 'el nombre con el que te registraron y el resultado de la prueba del torniquete, si te la hicieron. Si el consultorio cierra antes el seguimiento, también lo ya enviado.': 'the name you were registered with and the tourniquet test result, if you had one. If the clinic closes the follow-up first, what you already sent stays too.',
    'Acepto compartir': 'I agree to share', 'No compartir': 'Do not share', 'Pide a tu médico el código, o escanea su código QR con la cámara.': 'Ask your doctor for the code, or scan their QR code with your camera.',
    'Código': 'Code', 'Continuar': 'Continue', 'Nada se envía hasta que aceptes en la pantalla siguiente.': 'Nothing is sent until you agree on the next screen.', 'Escribe el código.': 'Enter the code.', 'Revisando…': 'Checking…',
    'Dejaste de compartir. Se borró del consultorio lo que enviaste.': 'You stopped sharing. What you sent was deleted from the clinic.', 'Faltan los datos.': 'The data is missing.', 'No se pudo avisar al consultorio. Inténtalo con conexión.': 'Could not reach the clinic. Try again with a connection.', 'Este celular ya no estaba vinculado.': 'This phone was no longer linked.',
    'Primero deja de compartir con el médico.': 'Stop sharing with your doctor first.',
    'El código no existe o ya venció. Pide uno nuevo a tu médico.': 'The code does not exist or has expired. Ask your doctor for a new one.', 'Demasiados intentos. Espera unos minutos.': 'Too many attempts. Wait a few minutes.',
    'No hay conexión con el consultorio. Inténtalo de nuevo.': 'No connection to the clinic. Try again.', 'El consultorio no respondió bien.': 'The clinic did not respond properly.', 'Falta aceptar.': 'You need to agree first.',
    // Información y leptospirosis
    'Dónde atenderte': 'Where to get care', 'Sin señal de alarma: centros de salud cerca': 'No warning sign: health centres nearby', 'Llamar al SAMU 106': 'Call SAMU ambulance 106', 'Orientación: Línea 113 del Minsa': 'Advice: Health Ministry line 113',
    'Los mapas se abren en Google Maps, que usa tu ubicación. La app no la guarda ni la envía.': 'Maps open in Google Maps, which uses your location. The app does not store or send it.',
    'Para saber': 'Good to know', 'Cómo avanza el dengue': "How dengue develops", 'Primero hay fiebre. Cuando baja la fiebre vienen los días de más peligro. Después viene la recuperación. Que baje la fiebre no quiere decir que ya pasó: es cuando más hay que cuidarse.': "First there is fever. When the fever drops come the most dangerous days. Then you recover. A lower fever does not mean it is over.",
    'Señales de alarma': 'Warning signs', 'Con uno solo, acude al hospital.': 'With even one, go to hospital.', 'Líquidos y reposo': 'Fluids and rest', 'Toma líquidos según te indique tu médico, descansa y anota cada vez que orines.': 'Drink fluids as your doctor says, rest and log every time you urinate.',
    'Remedios que no debes tomar': 'Medicines to avoid', 'Evita aspirina, ibuprofeno, naproxeno, diclofenaco, prednisona y dexametasona. Metamizol solo si un médico te evalúa. No te automediques.': 'Avoid aspirin, ibuprofen, naproxen, diclofenac, prednisone and dexamethasone. Metamizole only after a medical evaluation. Do not self-medicate.',
    'Cada semana': 'Every week', 'Vacía baldes, floreros y bebederos, y refriega por dentro las paredes antes de volver a llenarlos.': 'Empty buckets, vases and pet bowls, and scrub the inside walls before filling them again.', 'Bota esa agua en la tierra, no en el desagüe.': 'Pour that water onto soil, not down the drain.', 'El mosquito pega sus huevos en las paredes: cambiar solo el agua no los quita.': 'The mosquito sticks its eggs to the walls: changing only the water does not remove them.', 'Tapa bien los tanques con agua.': 'Cover water tanks tightly.', 'Bota o voltea lo que no sirve y puede juntar agua.': 'Throw out or turn over anything useless that can collect water.', 'Limpia el patio y las canaletas.': 'Clean the yard and gutters.', 'Si alguien tiene dengue': 'If someone has dengue', 'Que no lo piquen en toda la enfermedad.': 'Keep them from being bitten for the whole illness.', 'Él y su familia: repelente autorizado como dice el envase, ropa que cubra y mosquitero, también al descansar de día.': 'The patient and family: approved repellent as the label says, covering clothes and a mosquito net, also when resting by day.', 'Ver la lámina para imprimir': 'See the printable poster',
    'Que no piquen los mosquitos': 'Keep mosquitoes away', 'Vacía o tapa los recipientes con agua, cambia a menudo la de floreros y bebederos, y usa mosquitero y repelente, también durante la enfermedad para no contagiar a otros.': 'Empty or cover water containers, change water in vases and pet bowls often, and use a net and repellent, also while ill so you do not spread it.',
    'Se parece al dengue y se contagia por agua o barro con orina de animales, sobre todo ratas y ratones.': 'It resembles dengue and spreads through water or mud with animal urine, mainly rodents.', 'Responder 4 preguntas': 'Answer 4 questions', 'Falta que un médico apruebe esta información.': 'Content pending medical review.',
    '¿Podría ser leptospirosis?': 'Could it be leptospirosis?', 'Es para avisar a tu médico. No dice si la tienes o no.': "It is to let your doctor know. It does not say whether you have it.",
    '¿Tuviste contacto con agua estancada, de inundación o con barro en las últimas semanas?': 'Have you touched standing or flood water, or mud, in recent weeks?', '¿Hay ratas o ratones donde vives o trabajas?': 'Are there rats or mice where you live or work?',
    '¿Te duelen mucho las pantorrillas, las piernas o la parte baja de la espalda?': 'Do your calves, legs or lower back hurt a lot?', '¿Tienes los ojos rojos?': 'Are your eyes red?',
    'Guardar respuestas': 'Save answers', 'Cuéntale a tu médico para que revise si también es leptospirosis. Solo se sabe con análisis.': 'Tell your doctor: they should check for leptospirosis as well as dengue. Only tests can tell.',
    'Si pasa algo de esto, responde otra vez y cuéntale a tu médico.': 'If any of this appears, answer again and tell your doctor.', 'No respondió Sí a ninguna pregunta.': 'No question was answered Yes.', 'Responde al menos una pregunta.': 'Answer at least one question.',
    // Dictar
    'Anotaste 0 mL de orina': 'You logged 0 mL of urine', 'Llevas más de 6 horas sin orinar. Habla con tu médico o ve al hospital.': 'You have gone more than 6 hours without urinating. Contact your doctor or go to hospital.',
    'Hay algo que no propongo porque no quedó claro. Anótalo con los botones de Hoy.': 'Something was not clear, so I am not suggesting it. Log it with the buttons on Today.',
    'No se pudo guardar en este celular. Envía el resumen antes de cerrar la app.': 'Could not save on this phone. Send the summary before closing the app.', 'Volver a intentar': 'Try again', 'Guardado': 'Saved', 'No se guardó': 'Not saved',
    'Cuenta lo que quieres anotar': 'Say what you want to log', 'Temperatura 38 y medio, tomé dos vasos, oriné 300': 'Temperatura 38 y medio, tomé dos vasos, oriné 300', 'Por ahora solo entiende español.': 'For now it only understands Spanish.',
    'Hablar': 'Speak', 'Lo que hablas lo entiende tu navegador y puede salir del celular. También puedes usar el micrófono del teclado.': "Your browser turns your speech into text and it may leave the phone. You can also use the keyboard microphone.", 'Puedes usar el micrófono de tu teclado.': 'You can use your keyboard microphone.',
    'Revisar': 'Review', 'Esto entendí': 'This is what I understood', 'Guardar lo marcado': 'Save the checked items', 'Mencionaste una señal de alarma': 'You mentioned a warning sign', 'Mencionaste un remedio': 'You mentioned a medicine',
    'No se anota solo. Si lo tomas, ponlo en Datos del paciente.': 'It is not saved automatically. If you take it, add it under Patient details.',
    'Entendí metamizol (dipirona). Con dengue no se pone en inyección, y las pastillas solo si un médico te revisa.': 'I understood metamizole (dipyrone). With dengue, it must not be injected, and tablets only if a doctor examines you.', 'Sí, la tengo': 'Yes, I have it',
    'No entendí ningún dato. Prueba como en el ejemplo o usa los botones de Hoy.': 'I did not understand any data. Try it like the example or use the buttons on Today.', 'Escribe o di algo primero.': 'Type or say something first.', 'Marca al menos uno.': 'Check at least one.',
    'No se pudo escuchar. Usa el micrófono del teclado o escribe.': 'Could not hear. Use the keyboard microphone or type.', 'No se pudo escuchar. Escribe o usa el teclado.': 'Could not hear. Type or use the keyboard.',
    // Alarmas
    'Dolor fuerte de barriga': "Strong belly pain", 'Vómitos que no paran': "Vomiting that does not stop", 'Sangrado': 'Bleeding', 'Mucho sueño, inquietud o mal genio': "Very sleepy, restless or irritable", 'Mareo o desmayo': 'Dizziness or fainting', 'Cuesta respirar': "Hard to breathe", 'Orina muy poco': "Very little urine", 'Manos o pies fríos': "Cold hands or feet",
    '¿Te duele mucho la barriga, o el dolor no se quita?': 'Do you have belly pain that is strong or does not go away?', '¿Vomitas una y otra vez?': 'Are you vomiting again and again?', '¿Has tenido algún sangrado?': 'Have you had any bleeding?', '¿Tienes mucho sueño o estás muy decaído, inquieto o de mal genio?': 'Are you very sleepy, very weak, restless or irritable?', '¿Te has mareado o desmayado?': 'Have you felt dizzy or fainted?', '¿Te cuesta respirar?': 'Is it hard to breathe?', '¿Estás orinando muy poco?': 'Are you urinating very little?', '¿Tienes las manos o los pies fríos?': 'Are your hands or feet cold?',
    'No estoy seguro': 'Not sure', 'Volver a la pregunta anterior': 'Previous question', 'Salir sin guardar': 'Exit without saving', 'Con un solo Sí, la app te manda al hospital sin terminar las preguntas.': "With just one Yes, the app sends you to hospital without finishing the questions.",
    'Si el botón no llama, marca 106 en tu teléfono. Es gratis.': 'If the button does not call, dial 106 on your phone. It is free.',
    'Ve ahora al hospital': 'Go to hospital now', 'Mostrar resumen al médico': 'Show summary to the doctor', 'La marqué por error': 'I marked it by mistake',
    'Si tienes dudas, no esperes': 'If in doubt, do not wait', 'Llama a tu médico ahora o ve al hospital.': 'Call your doctor now or go to hospital.',
    'Si aparece alguno, anótalo aquí y acude al hospital.': 'If any appears, log it here and go to hospital.', '¿Qué señal tienes?': 'Which sign do you have?', '¿Es otra cosa y te preocupa? Habla con tu médico o ve al hospital.': 'Something else worrying you? Contact your doctor or go to hospital.',
    // Mensajes
    'Temperatura anotada': 'Temperature saved', 'Orina anotada': 'Urine saved', 'Análisis anotado': 'Lab results saved', 'Datos guardados': "Details saved", 'Se quitó la anotación': 'Entry removed',
    'Escribe la temperatura o marca si hay fiebre.': 'Enter the temperature or mark whether there is fever.', 'Anota al menos un dato.': 'Enter at least one value.', 'Anota los dos números de la presión.': 'Enter both pressure numbers.', 'La presión máxima debe ser mayor que la mínima.': 'The top pressure must be higher than the bottom one.',
    'Anota cuánto y las horas, o marca que no lo mediste.': 'Enter the amount and hours, or mark that you did not measure it.', 'Anota la cantidad.': 'Enter the amount.', 'Anota al menos un resultado.': 'Enter at least one result.', 'La fecha no puede ser futura.': 'The date cannot be in the future.',
    'Revisa la talla: en metros, por ejemplo 1.65.': 'Check the height: in metres, for example 1.65.', 'Ese día todavía no llega. Elige otro.': "That day has not come yet. Pick another.", 'Anota al menos una hora.': 'Enter at least one time.', 'Anota cuántos días.': 'Enter how many days.',
    'El archivo es demasiado grande para ser una copia.': 'The file is too large to be a backup.', 'El archivo no es una copia de Vigía Dengue.': 'This file is not a Vigía Dengue backup.', 'La copia es de otra versión de la app.': 'The backup is from another app version.', 'La copia no tiene pacientes.': 'The backup has no patients.'
  };

  const CAMPOS = { 'la temperatura': 'the temperature', 'el pulso': 'the pulse', 'el llenado capilar': 'capillary refill', 'la presión máxima': 'the top pressure', 'la presión mínima': 'the bottom pressure', 'el volumen': 'the volume', 'las horas': 'the hours', 'la cantidad': 'the amount', 'el hematocrito': 'hematocrit', 'los leucocitos': 'white cells', 'las plaquetas': 'platelets', 'la TGO': 'AST', 'la TGP': 'ALT', 'la edad': 'age', 'el peso': 'weight', 'la meta de líquidos': 'the fluid goal', 'los días': 'the days' };
  const LEPTO = { 'contacto con agua estancada o barro': 'contact with standing water or mud', 'roedores cerca': 'rodents nearby', 'dolor en piernas o espalda baja': 'leg or lower back pain', 'ojos rojos': 'red eyes' };
  const RIESGO = { 'diabetes': 'diabetes', 'hipertensión': 'high blood pressure', 'embarazo': 'pregnancy', 'gestante': 'pregnancy', 'obesidad': 'obesity', 'vive solo, lejos o sin transporte': 'living alone, far away or without transport', 'menos de 1 año': 'under 1 year old', '65 años o más': '65 or older', 'otro antecedente': 'another condition' };
  const DIAS = { domingo: 'Sunday', lunes: 'Monday', martes: 'Tuesday', 'miércoles': 'Wednesday', jueves: 'Thursday', viernes: 'Friday', 'sábado': 'Saturday' };
  const MESES = { enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August', setiembre: 'September', septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December' };
  const lista = (t, mapa) => t.split(/(, )/).map(x => x === ', ' ? x : (mapa && mapa[x]) || frase(x)).join('');
  const minus = t => t.charAt(0).toLowerCase() + t.slice(1);
  const signos = t => t.split(', ').map(x => minus(frase(x.charAt(0).toUpperCase() + x.slice(1)))).join(', ');

  /* Nombres de medicamentos que la app reconoce (ver logica.js). */
  const MEDICINAS = { 'aspirina': 'aspirin', 'ibuprofeno': 'ibuprofen', 'naproxeno': 'naproxen', 'diclofenaco': 'diclofenac', 'ketorolaco': 'ketorolac', 'ketoprofeno': 'ketoprofen',
    'meloxicam': 'meloxicam', 'piroxicam': 'piroxicam', 'indometacina': 'indomethacin', 'ácido mefenámico': 'mefenamic acid', 'nimesulida': 'nimesulide', 'aceclofenaco': 'aceclofenac',
    'celecoxib': 'celecoxib', 'etoricoxib': 'etoricoxib', 'prednisona': 'prednisone', 'prednisolona': 'prednisolone', 'dexametasona': 'dexamethasone', 'betametasona': 'betamethasone',
    'hidrocortisona': 'hydrocortisone', 'deflazacort': 'deflazacort' };
  const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);
  const LAB = [[/plaquetas/g, 'platelets'], [/leucocitos/g, 'white cells'], [/Hto /g, 'Hct '], [/TGO /g, 'AST '], [/TGP /g, 'ALT '], [/PCR /g, 'PCR '], [/leptospirosis: Sí/g, 'leptospirosis: yes'],
    [/Positivo/g, 'positive'], [/Negativo/g, 'negative'], [/No hecho/g, 'not done'], [/Por evaluar/g, 'to be evaluated'], [/Descartada/g, 'ruled out'], [/Sin evaluar/g, 'not evaluated']];

  const FALTA_SENAL = / \(revisar: falta la señal en lo anotado\)$/;
  const conSenal = t => FALTA_SENAL.test(t) ? `${frase(t.replace(FALTA_SENAL, ''))} (check: the sign is missing from the entries)` : frase(t);

  /* Frases con datos dentro. El orden importa: primero las más precisas. */
  const PATRONES = [
    [/^(.+) · hace (\d+ h(?: \d+ min)?|\d+ min)$/, (m, base, t) => `${frase(base)} · ${t} ago`],
    [/^Entendí (.+)\. Con dengue no se deben tomar antiinflamatorios ni corticoides\. Habla hoy con tu médico\.$/, (m, r) => `I understood ${lista(r, MEDICINAS)}. With dengue, anti-inflammatories and corticosteroids must not be taken. Talk to your doctor today.`],
    [/^Anotaste ([\d.]+) °C y no marcaste si tienes fiebre\. Revisa el dato\.$/, (m, t) => `You logged ${t} °C and did not mark whether you have a fever. Check the entry.`],
    [/^Anotaste ([\d.]+) °C y marcaste que no tienes fiebre\. Revisa ambos datos\.$/, (m, t) => `You logged ${t} °C and marked that you have no fever. Check both entries.`],
    [/^Anotaste ([\d.]+) °C y que no tienes fiebre, pero con ([\d.]+) °C marcaste que sí\. Revisa ambos datos\.$/, (m, t, a) => `You logged ${t} °C and no fever, but at ${a} °C you marked yes. Check both entries.`],
    [/^Día (\d+): vigila aunque se vaya la fiebre$/, (m, n) => `Day ${n}: keep watch even if the fever goes away`],
    [/^Orina anotada hoy: (\d+) (?:vez|veces)\.$/, (m, n) => `Urine logged today: ${n} ${n === '1' ? 'time' : 'times'}.`],
    [/^(\d\d:\d\d) · suero oral$/, (m, h) => `${h} · rehydration salts`],
    [/^Líquido: (\d+ mL) · suero oral$/, (m, v) => `Fluid: ${v} · rehydration salts`],
    [/^Suero oral (\d+ mL)$/, (m, v) => `Rehydration salts ${v}`],
    [/^Ya enviaste el reporte de (.+) de esta semana\.$/, (m, n) => `You already sent this week's report for ${frase(n)}.`],
    [/^Semana: (.+)$/, (m, v) => `Week: ${v}`],
    [/^Hasta el (\d\d\/\d\d\/\d{4}), a las (.+)\.$/, (m, d, h) => `Until ${d}, at ${h}.`],
    [/^Edad: (.+) años$/, (m, v) => `Age: ${v} years`],
    [/^Día de enfermedad: (.+)$/, (m, v) => `Day of illness: ${v}`],
    [/^Signo de alarma: (sí|no)$/, (m, v) => `Warning sign: ${v === 'sí' ? 'yes' : 'no'}`],
    [/^Paciente de ejemplo · (.+)$/, (m, r) => `Sample patient · ${r}`],
    [/^(.+)\. No se anota solo\.$/, (m, t) => `${mayus(signos(t))}. It is not saved automatically.`],
    [/^Día (\d+)$/, (m, n) => `Day ${n}`],
    [/^(?:Fase (\w+|\S+) · )?(domingo|lunes|martes|miércoles|jueves|viernes|sábado) (\d+) de (\w+)$/, (m, fase, d, n, mes) => `${fase ? `${frase(fase.charAt(0).toUpperCase() + fase.slice(1))} phase · ` : ''}${DIAS[d]}, ${MESES[mes]} ${n}`],
    [/^hoy (\d\d:\d\d)$/, (m, h) => `today ${h}`],
    [/^plaquetas · (.+)$/, (m, c) => `platelets · ${frase(c)}`],
    [/^(\d+ lpm) · (.+)$/, (m, a, c) => `${a.replace('lpm', 'bpm')} · ${frase(c)}`],
    [/^lpm$/, () => 'bpm'],
    [/^(\d+) mil$/, (m, n) => `${n}k`],
    [/^de ([\d.,\s]+)$/, (m, n) => `of ${n}`],
    [/^(.+) · hoy ([\d.,\s]+) mL(?: de ([\d.,\s]+))?$/, (m, quien, a, b) => `${frase(quien)} · today ${a} mL${b ? ` of ${b}` : ''}`],
    [/^(.+) tiene una señal de alarma anotada$/, (m, n) => `${n} has a warning sign logged`],
    [/^Van (\d+) h desde la última orina anotada$/, (m, h) => `${h} h since the last urine entry`],
    [/^Anotaste (.+)\. Por eso te deben ver y vigilar en un centro de salud, aunque no tengas señales de alarma\.$/, (m, r) => `You logged ${r.split(/, (?!lejos)/).map(x => RIESGO[x] || frase(x)).join(', ')}. With that, you should be seen and monitored at a health facility, even without warning signs.`],
    [/^Anotaste (.+)\. Con dengue no se deben tomar antiinflamatorios ni corticoides\. Habla hoy con tu médico\.$/, (m, r) => `You logged ${lista(r, MEDICINAS)}. With dengue, anti-inflammatories and corticosteroids must be avoided. Contact your doctor today.`],
    [/^Pasaron ([\d.]+) h entre una orina y otra$/, (m, h) => `${h} h passed between two urine entries`],
    [/^(.+)\. También cuenta si te duele al tocar la barriga\.$/, (m, s) => `${frase(s)}. It also counts if your belly hurts when touched.`],
    [/^(.+)\. Cualquier sangre: en las encías o la nariz, moretones, sangre por la vagina o regla muy fuerte\.$/, (m, s) => `${frase(s)}. Any kind: gums, nose, bruises on the skin, vaginal bleeding or a very heavy period.`],
    [/^(.+)\. Cualquier sangre: en las encías o la nariz, moretones, sangre por la vagina o regla muy fuerte\. También sangre en la orina o heces negras\.$/, (m, s) => `${frase(s)}. Any kind: gums, nose, bruises on the skin, vaginal bleeding, a very heavy period, blood in the urine or black stools.`],
    /* Reglas en prueba */
    [/^Presión baja: (.+)$/, (m, v) => `Low blood pressure: ${v}`],
    [/^Presión: (\d+\/\d+)$/, (m, v) => `Blood pressure: ${v}`],
    [/^Llenado capilar lento: ([\d.,]+) s$/, (m, v) => `Slow capillary refill: ${v} s`],
    [/^Tu hematocrito subió: de ([\d.]+)% a ([\d.]+)%$/, (m, a, b) => `Your haematocrit went up: from ${a}% to ${b}%`],
    [/^Regla en prueba, por validar por un médico\. Fuente: (.+)\.$/, (m, f) => `Test rule, to be checked by a doctor. Source: ${f}.`],
    [/^Por validar por un médico\. Fuente: (.+)\.$/, (m, f) => `To be checked by a doctor. Source: ${f}.`],
    [/^A las (\d\d:\d\d) respondiste No a las 8 señales de alarma de la cartilla\.$/, (m, h) => `At ${h} you answered No to the card's 8 warning signs.`],
    [/^A las (\d\d:\d\d) respondiste No a las 8 señales de alarma\.$/, (m, h) => `At ${h} you answered No to all 8 warning signs.`],
    [/^Tienes dudas sobre: (.+)\. Habla con tu médico o ve al hospital\.$/, (m, t) => `You are unsure about: ${signos(t)}. Contact your doctor or go to hospital.`],
    [/^No estás seguro sobre: (.+)\.$/, (m, t) => `You are not sure about: ${signos(t)}.`],
    [/^Señales anotadas: (.+)\.$/, (m, t) => `Signs logged: ${signos(t)}.`],
    [/^La vez anterior fue (.+)\.$/, (m, c) => `Last time was ${frase(c)}.`],
    [/^· pregunta (\d+) de (\d+)$/i, (m, a, b) => `· question ${a} of ${b}`],
    [/^Señal anotada (.+)$/, (m, c) => `Sign logged ${frase(c)}`],
    [/^A las (\d\d:\d\d) respondiste (.+)$/, (m, h, r) => `At ${h} you answered ${r}`],
    [/^Paciente: (.+)\. Cambiar$/, (m, n) => `Patient: ${frase(n)}. Change`],
    [/^(.+) \(ejemplo\)$/, (m, n) => `${frase(n)} (sample)`],
    [/^(\d+) pacientes$/, (m, n) => `${n} patients`],
    [/^Los datos los recibe (.+), correo (.+)\.$/, (m, r, c) => `${r} receives the data, email ${c}.`],
    [/^Compartiendo con (.+) · hay cambios sin enviar$/, (m, c) => `Sharing with ${frase(c)} · changes not sent yet`],
    [/^Compartiendo con (.+)$/, (m, c) => `Sharing with ${frase(c)}`],
    [/^Última: (\S+)$/, (m, f) => `Last: ${f}`],
    [/^Suero oral hoy: ([\d.,\s]+) mL$/, (m, v) => `Rehydration salts today: ${v} mL`],
    [/^Última orina: (.+)$/, (m, v) => `Last urine: ${frase(v)}`],
    [/^Última copia: (\S+) a las (\S+)\. Tiene datos de salud: guárdala en un lugar seguro\.$/, (m, f, h) => `Last backup: ${f} at ${h}. It contains health data: keep it somewhere safe.`],
    [/^Hora (\d)$/, (m, n) => `Time ${n}`],
    [/^Copia restaurada: (\d+) paciente\(s\) y (\d+) anotación\(es\) que faltaban\.(?: No se trajo lo que habías borrado o corregido \((\d+)\)\.)?( Lo recuperado también se envía al consultorio\.)?$/, (m, p, a, om, envio) => `Backup restored: ${p} patient(s) and ${a} missing entries.${om ? ` What you had deleted or corrected was not brought back (${om}).` : ''}${envio ? ' What was recovered is also sent to the clinic.' : ''}`],
    [/^Este código es para (.+)\. Si no vas a compartir los datos de esa persona, toca «No compartir»\.$/, (m, n) => `This code is for ${n}. If you are not going to share that person's data, tap “Do not share”.`],
    [/^Se envían la ficha y las anotaciones de (.+)\.$/, (m, n) => `The profile and entries for ${n} are sent.`],
    [/^Enviado (.+)\.$/, (m, c) => `Sent ${frase(c)}.`],
    [/^¿Compartir con (.+)\?$/, (m, c) => `Share with ${frase(c)}?`],
    [/^la ficha y las anotaciones de (.+), también lo que anotes después\. Son datos de salud\.$/, (m, n) => `the profile and entries for ${n}, including what you log later. This is health data.`],
    [/^Compartes los datos de (.+)\. Si es otra persona, cámbiala en$/, (m, n) => `You are sharing data for ${n}. If it is someone else, switch in`],
    [/^(.+) cerró el seguimiento\. Lo nuevo ya no se envía\.$/, (m, c) => `${frase(c)} closed the follow-up. New entries are no longer sent.`],
    [/^Respondió Sí a: (.+)\.$/, (m, t) => `Answered Yes to: ${lista(t, LEPTO)}.`],
    [/^Revisa (.+): escribe un número entre (\S+) y (\S+)\.$/, (m, c, a, b) => `Check ${CAMPOS[c] || c}: enter a number from ${a} to ${b}.`],
    [/^(\d+) mL anotados$/, (m, n) => `${n} mL saved`],
    [/^(\d+) datos anotados$/, (m, n) => `${n} entries saved`],
    [/^Presión (\d+\/\d+)$/, (m, v) => `Pressure ${v}`],
    [/^Pulso (\d+)$/, (m, v) => `Pulse ${v}`],
    [/^Plaquetas (\d+)$/, (m, v) => `Platelets ${v}`],
    [/^Hematocrito (\S+)$/, (m, v) => `Hematocrit ${v}`],
    [/^Temperatura (\S+ °C)$/, (m, v) => `Temperature ${v}`],
    [/^Líquido (\d+ mL)$/, (m, v) => `Fluid ${v}`],
    [/^Líquido: (\d+ mL)$/, (m, v) => `Fluid: ${v}`],
    [/^Orinó, sin medir$/, () => 'Urinated, not measured'],
    [/^Orina rojiza, sin medir$/, () => 'Reddish urine, not measured'],
    [/^Orina rojiza, (\d+ mL)$/, (m, v) => `Reddish urine, ${v}`],
    [/^orinó, sin medir$/, () => 'urinated, not measured'],
    [/^Orina (\d+ mL)$/, (m, v) => `Urine ${v}`],
    [/^Orina: (.+)$/, (m, v) => `Urine: ${frase(v)}`],
    [/^(\d+ mL) en (\S+ h)$/, (m, v, h) => `${v} in ${h}`],
    [/^Alarma: (.+)$/, (m, s) => `Alarm: ${conSenal(s)}`],
    [/^Preguntas de alarma: (.+)$/, (m, t) => { const falta = FALTA_SENAL.test(t), k = t.replace(FALTA_SENAL, ''); return `Warning-sign questions: ${({ 'con un Sí': 'one Yes', 'con dudas': 'unsure', 'No a los 8 signos': 'No to all 8', 'incompleto': 'incomplete' })[k] || k}${falta ? ' (check: the sign is missing from the entries)' : ''}`; }],
    [/^Análisis: (.*)$/, (m, t) => `Lab: ${LAB.reduce((r, [de, a]) => r.replace(de, a), t)}`],
    [/^((?:(?:con|sin) fiebre(?: \(revisar: no coincide con la temperatura\))?|[\d.]+ °C|pulso \d+|llenado \S+ s|PA \d+\/\d+)(?:, (?:(?:con|sin) fiebre(?: \(revisar: no coincide con la temperatura\))?|[\d.]+ °C|pulso \d+|llenado \S+ s|PA \d+\/\d+))*)$/, (m, t) => t.replace('(revisar: no coincide con la temperatura)', '(check: does not match the temperature)').replace('con fiebre', 'fever').replace('sin fiebre', 'no fever').replace('pulso', 'pulse').replace('llenado', 'refill').replace('PA ', 'BP ')],
    [/^(Sí|No)( \(revisar\))? (\d\d:\d\d)$/, (m, r, v, h) => `${r === 'Sí' ? 'Yes' : 'No'}${v ? ' (check)' : ''} ${h}`],
    [/^(Temperatura|Plaquetas|Hematocrito) por día de enfermedad$/, (m, t) => `${frase(t)} by day of illness`],
    [/^Plaquetas \(\/mm³\)$/, () => 'Platelets (/mm³)'],
    [/^Día (\d+)\.$/, (m, d) => `Day ${d}.`],
    [/^Versión del (\d{2})\/(\d{2})\/(\d{4})$/, (m, d, mes, a) => `Version of ${Object.values(MESES).filter((x, i, l) => l.indexOf(x) === i)[Number(mes) - 1]} ${Number(d)}, ${a}`],
    [/^Datos: registro de Susalud al (.+) y lista de unidades de dengue del Minsa al (.+)\. No hemos probado los teléfonos\.$/, (m, a, b) => `Data: Susalud registry as of ${a} and Ministry of Health list of dengue units as of ${b}. We have not tested the phone numbers.`],
    [/^Camas libres para dengue: (\d+) de (\d+)$/, (m, a, b) => `Free dengue beds: ${a} of ${b}`],
    [/^Camas libres de hospital, para cualquier enfermedad: (\d+) de (\d+)$/, (m, a, b) => `Free hospital beds, any illness: ${a} of ${b}`],
    [/^Dato del Minsa del (.+)\. Hoy puede ser distinto\.$/, (m, f) => `Health Ministry figure from ${f}. It may be different today.`],
    [/^Dato del Minsa: dengue del (.+), hospital del (.+)\. Hoy puede ser distinto\.$/, (m, a, b) => `Health Ministry figures: dengue from ${a}, hospital from ${b}. It may be different today.`],
    [/^Última revisión de las camas en el tablero del Minsa: (\S+) a las (\d\d:\d\d)\.$/, (m, f, h) => `Beds last checked on the Health Ministry board: ${f} at ${h}.`],
    [/^Próximo control: (\d\d\/\d\d\/\d{4})\.$/, (m, f) => `Next check-up: ${f}.`],
    [/^(Sí hubo|No hubo) atención(.*)$/, (m, v, r) => `${v === 'Sí hubo' ? 'Seen by staff' : 'Not seen'}${r.replace(' · Lugar: ', ' · Place: ').replace(' · Indicaciones: ', ' · Instructions: ').replace(' · Próximo control: ', ' · Next check-up: ')}`],
    [/^Las camas son las del tablero del Minsa del (.+)\. Con internet se ponen al día\.$/, (m, f) => `Bed figures are from the Health Ministry board on ${f}. They update when you are online.`],
    [/^La ubicación no es exacta\. Puede fallar por unos (\d+) km\.$/, (m, n) => `The location is not exact. It may be off by about ${n} km.`],
    [/^Llamar ((?:\(\d+\) )?[\d ]+)$/, (m, t) => `Call ${t}`],
    [/^(Minsa|Gobierno Regional|EsSalud) · (.+?)(?: · a (menos de 1|\d+) km)?$/, (m, i, d, km) => `${i === 'Gobierno Regional' ? 'Regional government' : i} · ${d}${km ? ` · ${km === 'menos de 1' ? 'less than 1' : km} km away` : ''}`],
    [/^Pregunta (\d+) de (\d+)$/, (m, a, b) => `Question ${a} of ${b}`],
    [/^(domingo|lunes|martes|miércoles|jueves|viernes|sábado) (\d+) (ene|feb|mar|abr|may|jun|jul|ago|set|oct|nov|dic)$/, (m, d, n, mes) =>
      `${{ domingo: 'Sun', lunes: 'Mon', martes: 'Tue', 'miércoles': 'Wed', jueves: 'Thu', viernes: 'Fri', 'sábado': 'Sat' }[d]}, ${{ ene: 'Jan', feb: 'Feb', mar: 'Mar', abr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', ago: 'Aug', set: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dec' }[mes]} ${n}`],
    [/^(\d+\/\d+ · )?(\d+) lpm · (.+)$/, (m, a, n, c) => `${a || ''}${n} bpm · ${frase(c)}`],
    [/^([\d.,\s]+) plaquetas · (.+)$/, (m, n, c) => `${n} platelets · ${frase(c)}`],
    [/^D(\d+), (.+?): (.+)$/, (m, d, c, v) => `D${d}, ${frase(c)}: ${v}`]
  ];

  function frase(k) {
    if (Object.prototype.hasOwnProperty.call(EXACTO, k)) return EXACTO[k];
    if (k.endsWith('.') && Object.prototype.hasOwnProperty.call(EXACTO, k.slice(0, -1))) return EXACTO[k.slice(0, -1)] + '.';
    for (const [re, fn] of PATRONES) { const m = re.exec(k); if (m) return fn(...m); }
    return k;
  }
  /* Traduce respetando los espacios de los bordes. */
  function traducir(t) {
    const k = String(t).replace(/\s+/g, ' ').trim();
    if (!k) return t;
    const r = frase(k);
    return r === k ? t : t.match(/^\s*/)[0] + r + t.match(/\s*$/)[0];
  }

  const ATRIBUTOS = ['placeholder', 'aria-label', 'title'];
  function revisarTexto(n) {
    const padre = n.parentNode;
    if (!padre || padre.nodeName === 'TEXTAREA' || (padre.closest && padre.closest('[data-sin-traducir]'))) return;
    /* Una opción sin "value" guarda su texto: se fija el original antes de traducir. */
    if (padre.nodeName === 'OPTION' && !padre.hasAttribute('value')) padre.setAttribute('value', n.nodeValue);
    const t = traducir(n.nodeValue);
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  function revisar(nodo) {
    if (nodo.nodeType === 3) return revisarTexto(nodo);
    if (nodo.nodeType !== 1) return;
    for (const a of ATRIBUTOS) {
      const v = nodo.getAttribute(a);
      if (v) { const t = traducir(v); if (t !== v) nodo.setAttribute(a, t); }
    }
    nodo.childNodes.forEach(revisar);
  }

  if (actual === 'en' && typeof document !== 'undefined') {
    document.documentElement.lang = 'en';
    const zonas = ['nueva', 'app', 'capa', 'brindis'].map(id => document.getElementById(id)).filter(Boolean);
    /* Corre antes de pintar: no se llega a ver el texto en español. */
    const o = new MutationObserver(cambios => {
      for (const c of cambios) {
        if (c.type === 'childList') c.addedNodes.forEach(revisar);
        else if (c.type === 'characterData') revisarTexto(c.target);
        else revisar(c.target);
      }
    });
    zonas.forEach(z => { revisar(z); o.observe(z, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS }); });
  }

  const api = {
    actual: () => actual,
    traducir,
    cambiar(a) {
      try { localStorage.setItem(CLAVE, a === 'en' ? 'en' : 'es'); } catch (e) { return; }
      location.reload();
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Idioma = api;
})(typeof window !== 'undefined' ? window : globalThis);
