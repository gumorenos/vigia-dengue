/* Reglas que falta que apruebe un médico: la app lo dice en cada aviso. Cada
   cifra sale de una fuente; donde no hay fuente, no hay regla. Lo que suman al
   panel del médico solo corre en la versión de prueba (PRUEBA).
   Más en docs/reglas-revision-medica.md */
(function (raiz) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logica.js') : raiz.Logica;
  const host = raiz.location ? raiz.location.hostname : '';
  const PRUEBA = ['vigia-dengue-staging.pages.dev', 'localhost', '127.0.0.1'].includes(host);

  const VENTANA = 24 * 3600000;
  /* Las cifras que usan estos avisos y el orden del panel (gravedad.js). */
  const CIFRAS = L.CIFRAS;
  const NTS = 'NTS 211 del Minsa';
  const OPS = 'guía de la OPS';
  const CDC = 'guía de bolsillo del CDC';
  const EPI = 'respuesta del epidemiólogo que revisó la app';

  const HORA = 3600000;
  /* Dos análisis «consecutivos», según la respuesta del epidemiólogo (CDC: 6 horas entre uno y otro). */
  const HORAS_ENTRE_ANALISIS = 6;

  /* El último análisis subió frente al anterior. Es progresivo si entre los dos
     pasaron 6 horas o más, o si el anterior ya había subido. */
  function hematocrito(estado, ahora) {
    const htos = L.porFecha(estado.lab || []).filter(l => l.hto != null && L.yaPaso(l, ahora));
    const hto = htos[htos.length - 1], antes = htos[htos.length - 2], previo = htos[htos.length - 3];
    if (!antes || !(hto.hto > antes.hto)) return null;
    const progresivo = hto.ts - antes.ts >= HORAS_ENTRE_ANALISIS * HORA || !!(previo && antes.hto > previo.hto);
    return { hto, antes, progresivo };
  }

  /* Avisos de las últimas 24 horas que se suman a los de logica.js. El
     hematocrito no avisa al paciente: el médico lo reservó al personal de salud,
     así que solo va en el resumen. */
  function avisos(estado, ahora) {
    const salida = [];
    const reciente = x => x && ahora - x.ts < VENTANA;

    if ((estado.liquidos || []).some(x => x.noTolera && reciente(x) && L.yaPaso(x, ahora))) {
      salida.push({ id: 'no_tolera', nivel: 'rojo', titulo: 'No puedes tomar líquidos o los vomitas',
        texto: 'Ve al hospital ahora.', fuente: EPI });
    }
    return salida;
  }

  /* Hora de la última atención después de la cual se volvieron a responder las
     ocho preguntas de alarma, todas con No. */
  function atendidoYRevisado(estado, ahora) {
    const hasta = x => L.yaPaso(x, ahora);
    const limpio = Math.max(0, ...(estado.controles || []).filter(c => hasta(c) && L.SIGNOS.every(s => (c.respuestas || {})[s.id] === 'no')).map(c => c.ts));
    return Math.max(0, ...(estado.atenciones || []).filter(a => a.atendido === 'si' && hasta(a) && a.ts <= limpio).map(a => a.ts));
  }

  /* Los avisos graves no se van solos porque pase el tiempo o llegue un dato
     mejor: siguen hasta que se anota que un médico atendió y, después, se
     responde No a las ocho preguntas. */
  function anteriores(estado, ahora) {
    const hasta = x => L.yaPaso(x, ahora);
    const visto = atendidoYRevisado(estado, ahora);
    const edad = (estado.ficha || {}).edad;
    const actuales = new Set([...L.avisosGraves(estado, ahora), ...avisos(estado, ahora)].filter(a => a.nivel === 'rojo').map(a => a.id));
    const ultimos = {};
    const sumar = (id, x, texto) => {
      if (x.ts > visto && hasta(x) && !actuales.has(id) && !(ultimos[id] && ultimos[id].ts >= x.ts)) ultimos[id] = { id, ts: x.ts, texto };
    };
    /* La fiebre de un bebé menor de 3 meses tampoco se olvida al pasar un día. */
    for (const g of L.datosGraves(estado, ahora)) if (g.id === 'fiebre_lactante') sumar(g.id, g.dato, g.titulo);
    for (const r of estado.registros || []) {
      if (r.pas != null && r.pad != null) {
        if (r.pas < CIFRAS.pasMinima && (edad == null || edad >= CIFRAS.adulto)) sumar('presion_baja', r, `Presión baja: ${r.pas}/${r.pad}`);
        else if (r.pas - r.pad <= CIFRAS.presionJunta) sumar('presion_junta', r, `Presión con las cifras muy juntas: ${r.pas}/${r.pad}`);
      }
      if (r.llenado != null && r.llenado > CIFRAS.llenadoMaximo) sumar('llenado', r, `Llenado capilar lento: ${r.llenado} s`);
    }
    for (const l of estado.lab || []) {
      const alta = Math.max(l.tgo || 0, l.tgp || 0);
      if (alta >= CIFRAS.transaminasas) sumar('transaminasas', l, `TGO o TGP muy alta: ${alta}`);
    }
    for (const o of estado.orina || []) {
      if (o.color === 'Rojizo') sumar('orina_rojiza', o, 'Orina rojiza');
      if (o.ml === 0 && o.horas >= 6) sumar('orina_cero', o, '6 horas o más sin orinar');
    }
    for (const x of estado.liquidos || []) if (x.noTolera) sumar('no_tolera', x, 'No podías tomar líquidos o los vomitabas');
    return Object.values(ultimos).sort((a, b) => b.ts - a.ts);
  }

  /* Ante la duda cuenta: solo se descartan vitaminas, suero y sales. */
  const puedeBajarFiebre = n => !/^\s*(?:vitamina|suero|sales\b|sro\b|[aá]cido f[oó]lico|hierro\b|zinc\b)/i.test(n)
    || /paracetamol|acetaminofen|antigripal/i.test(n) || L.medicamentosAEvitar(n).length > 0 || L.mencionaMetamizol(n);

  /* Fases según la fiebre, no según el día. Los días 3 al 7 quedan como guía.
     La app no declara la recuperación: eso lo decide el médico. */
  function fase(estado, ahora) {
    const hasta = x => L.yaPaso(x, ahora);
    const conFiebre = r => r.fiebre === 'si' || r.temp >= 38;
    const medidas = L.porFecha(estado.registros || []).filter(r => hasta(r) && (conFiebre(r) || r.fiebre === 'no'));
    const ultimaFiebre = medidas.filter(conFiebre).pop();
    if (!ultimaFiebre) return null;
    const ultima = medidas[medidas.length - 1];
    if (ahora - ultima.ts >= VENTANA) return { tipo: 'sin_datos' };
    const despues = medidas.filter(r => r.ts > ultimaFiebre.ts);
    if (!despues.length) return { tipo: 'febril' };
    if (despues.length < 2) return { tipo: 'una_lectura' };
    /* También cuenta la toma de temperatura en la que marcó que había tomado algo. */
    const remedio = L.porFecha([...(estado.remedios || []).filter(x => puedeBajarFiebre(x.nombre)), ...despues.filter(r => r.bajar === 'si')]).filter(hasta).pop();
    const conRemedio = !!remedio && remedio.ts > ultimaFiebre.ts;
    return { tipo: 'critica', conRemedio, horas: Math.max(0, Math.floor((ahora - (conRemedio ? remedio.ts : ultimaFiebre.ts)) / HORA)) };
  }

  /* Remedios anotados en las últimas 24 horas. No hay dosis máxima: la da el médico. */
  const ES_PARACETAMOL = /paracetamol|acetaminofen|panadol/i;
  const ES_ANTIGRIPAL = /antigripal|gripe|resfri/i;
  function remediosDelDia(estado, ahora) {
    const lista = L.porFecha(estado.remedios || []).filter(x => L.yaPaso(x, ahora) && ahora - x.ts < VENTANA);
    const solos = lista.filter(x => ES_PARACETAMOL.test(x.nombre) && !ES_ANTIGRIPAL.test(x.nombre));
    const antigripales = lista.some(x => ES_ANTIGRIPAL.test(x.nombre)) || ES_ANTIGRIPAL.test((estado.ficha || {}).medicamentos || '');
    return { lista, tomas: solos.length, mg: solos.reduce((s, x) => s + (x.mg || 0), 0), sinCantidad: solos.filter(x => !x.mg).length, doble: antigripales && solos.length > 0 };
  }

  /* Aviso de tope de paracetamol: 3 g en 24 horas en adultos de más de 50 kg sin
     factores de riesgo y 60 mg por kilo en niños de 3 meses a más. Lo dio un
     médico que revisó la app. Fuera de eso, o si la suma está incompleta, la app
     no da cifra: dice que no puede calcularlo. No es permiso para llegar a la cifra. */
  const TOPE = { adultoMg: 3000, pesoAdulto: 50, ninoMgKg: 60, minMeses: 3, adulto: 18 };
  function topeParacetamol(estado, ahora) {
    const f = estado.ficha || {};
    const r = remediosDelDia(estado, ahora);
    if (!r.tomas) return null;
    const sinCalculo = { sinCalculo: true };
    if (f.edad == null || !f.peso) return sinCalculo;
    const adulto = f.edad >= TOPE.adulto;
    /* En niños, tener menos de un año no impide calcular desde los 3 meses. */
    if (L.motivosRiesgo(f).some(m => adulto || m !== 'menos de 1 año')) return sinCalculo;
    if (adulto && !(f.peso > TOPE.pesoAdulto)) return sinCalculo;
    if (f.edad < 1 && !(f.edadMeses >= TOPE.minMeses)) return sinCalculo;
    const tope = adulto ? TOPE.adultoMg : Math.round(TOPE.ninoMgKg * f.peso);
    if (r.mg >= tope) return { mg: r.mg, tope, porKilo: !adulto };
    /* Bajo el tope solo vale si se sumó todo lo que trae paracetamol. */
    return r.sinCantidad || r.doble ? sinCalculo : null;
  }

  /* Lo que el panel del médico suma en la versión de prueba. */
  function graves(estado, ahora) {
    const salida = [];
    const h = hematocrito(estado, ahora);
    if (h && h.progresivo) salida.push({ n: 3, tipo: 'hematocrito seguido', texto: `Hematocrito que sigue subiendo: de ${h.antes.hto}% a ${h.hto.hto}%`, ts: h.hto.ts, clave: 'htop:' + (h.hto.id || h.hto.ts) });
    for (const x of estado.liquidos || []) {
      if (x.noTolera && L.yaPaso(x, ahora)) salida.push({ n: 3, tipo: 'no tolera', texto: 'No puede tomar líquidos o los vomita', ts: x.ts, clave: 'tolera:' + (x.id || x.ts) });
    }
    return salida;
  }

  /* Para el resumen del médico: horas sin fiebre, avisos que siguen y remedios. */
  function destacados(estado, ahora) {
    const salida = [];
    const sumar = (tipo, texto) => salida.push({ tipo, texto });
    const fecha = ts => `${L.fechaDMA(L.fechaLocal(ts))} ${L.horaLocal(ts)}`;
    const f = fase(estado, ahora);
    if (f && f.tipo === 'critica') sumar('fiebre', `${f.horas} h desde la última fiebre${f.conRemedio ? ' o remedio para la fiebre' : ''} anotada`);
    else if (f && f.tipo === 'una_lectura') sumar('fiebre', 'Una sola toma sin fiebre: todavía no se cuentan las horas');
    else if (f && f.tipo === 'sin_datos') sumar('fiebre', 'Tuvo fiebre y no hay temperatura anotada en las últimas 24 horas');
    for (const a of avisos(estado, ahora).filter(a => a.nivel === 'rojo')) sumar('dato', a.titulo);
    /* Puede haber una atención anotada y que el aviso siga porque no se
       volvieron a responder las preguntas: el resumen no debe decir que no la hubo. */
    const huboAtencion = ts => (estado.atenciones || []).some(x => x.atendido === 'si' && x.ts >= ts && L.yaPaso(x, ahora));
    for (const a of anteriores(estado, ahora)) sumar('dato', `Antes, ${huboAtencion(a.ts) ? 'con atención anotada y sin descartar señales de alarma' : 'sin atención anotada'}: ${a.texto} (${fecha(a.ts)})`);
    const htos = L.porFecha(estado.lab || []).filter(l => l.hto != null && L.yaPaso(l, ahora));
    const subida = htos.map((l, i) => hematocrito({ lab: htos.slice(0, i + 1) }, ahora)).filter(h => h && h.progresivo).pop();
    if (subida && subida.hto.ts > atendidoYRevisado(estado, ahora)) sumar('dato', `Hematocrito que sigue subiendo: de ${subida.antes.hto}% a ${subida.hto.hto}% (${fecha(subida.hto.ts)})`);
    const r = remediosDelDia(estado, ahora);
    if (r.lista.length) sumar('remedio', 'Remedios en las últimas 24 horas: ' + r.lista.map(x => `${x.nombre}${x.mg ? ` ${x.mg} mg` : ''}`).join(', ') + (r.mg ? `. Paracetamol: ${r.mg} mg${r.sinCantidad ? ', sin contar tomas sin cantidad' : ''}${r.doble ? ', sin contar remedios para la gripe' : ''}` : ''));
    return salida;
  }

  /* Cuando ya bajó la fiebre: qué pide la OPS antes de dar por superado el peligro. */
  const NOTA_ALTA = 'Que se vaya la fiebre no basta. Para dar de alta, la OPS pide, entre otras cosas, 48 horas sin fiebre y sin remedios para la fiebre. Lo decide tu médico.';
  const SANGRADO_EXTRA = ' También sangre en la orina o heces negras.';

  const sangrado = L.SIGNOS.find(x => x.id === 'sangrado');
  if (sangrado && !sangrado.ayuda.endsWith(SANGRADO_EXTRA)) sangrado.ayuda += SANGRADO_EXTRA;
  /* El dictado pregunta por lo mismo que la ayuda. */
  L.EXTRA_DESTACADOS.push(destacados);
  L.MENCIONES.push(['sangrado', /heces (muy )?negras|(popo|caca|deposicion(es)?) (muy )?negr[ao]s?/]);

  const api = { PRUEBA, CIFRAS, avisos, anteriores, fase, remediosDelDia, topeParacetamol, TOPE, graves, NOTA_ALTA, destacados, SANGRADO_EXTRA, FUENTES: { NTS, OPS, CDC, EPI } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Provisional = api;
})(typeof window !== 'undefined' ? window : globalThis);
