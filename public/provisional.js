/* Reglas en prueba, por validar por un médico. Solo se encienden en la dirección
   de prueba (staging) y en la computadora de quien desarrolla: en la app
   publicada no se muestran. Cada cifra sale de una fuente; donde no hay fuente,
   no hay regla. Más en docs/reglas-revision-medica.md */
(function (raiz) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logica.js') : raiz.Logica;
  const host = raiz.location ? raiz.location.hostname : '';
  const ACTIVO = ['vigia-dengue-staging.pages.dev', 'localhost', '127.0.0.1'].includes(host);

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
    const htos = L.porFecha(estado.lab || []).filter(l => l.hto != null && l.ts <= ahora + 60000);
    const hto = htos[htos.length - 1], antes = htos[htos.length - 2], previo = htos[htos.length - 3];
    if (!antes || !(hto.hto > antes.hto)) return null;
    const progresivo = hto.ts - antes.ts >= HORAS_ENTRE_ANALISIS * HORA || !!(previo && antes.hto > previo.hto);
    return { hto, antes, progresivo };
  }

  /* Avisos según la última medida de cada cosa, si es de las últimas 24 horas. */
  function avisos(estado, ahora) {
    const salida = [];
    const reciente = x => x && ahora - x.ts < VENTANA;
    const ultimo = (lista, hay) => L.porFecha(lista || []).filter(x => hay(x) && x.ts <= ahora + 60000).pop();
    const edad = (estado.ficha || {}).edad;

    const pa = ultimo(estado.registros, r => r.pas != null && r.pad != null);
    if (reciente(pa)) {
      /* La cifra mínima de la norma es para adultos. Sin edad anotada, se avisa
         igual. Para niños no hay cifra: queda por preguntar. */
      if (pa.pas < CIFRAS.pasMinima && (edad == null || edad >= CIFRAS.adulto)) {
        salida.push({ id: 'presion_baja', nivel: 'rojo', titulo: `Presión baja: ${pa.pas}/${pa.pad}`,
          texto: 'Con menos de 90 de presión máxima, ve al hospital ahora.', fuente: NTS });
      } else if (pa.pas - pa.pad <= CIFRAS.presionJunta) {
        salida.push({ id: 'presion_junta', nivel: 'rojo', titulo: `Presión: ${pa.pas}/${pa.pad}`,
          texto: 'Las dos cifras están muy juntas (20 o menos de diferencia). Ve al hospital ahora.', fuente: NTS });
      }
    }
    const llenado = ultimo(estado.registros, r => r.llenado != null);
    if (reciente(llenado) && llenado.llenado > CIFRAS.llenadoMaximo) {
      salida.push({ id: 'llenado', nivel: 'rojo', titulo: `Llenado capilar lento: ${llenado.llenado} s`,
        texto: 'Si el color tarda más de 2 segundos en volver, ve al hospital ahora.', fuente: NTS });
    }
    /* Una orina rojiza de las últimas 24 horas sigue contando aunque después salga clara. */
    if ((estado.orina || []).some(o => o.color === 'Rojizo' && reciente(o) && o.ts <= ahora + 60000)) {
      salida.push({ id: 'orina_rojiza', nivel: 'rojo', titulo: 'Anotaste orina rojiza',
        texto: 'Puede ser sangre. Ve al hospital ahora.', fuente: CDC });
    }
    const h = hematocrito(estado, ahora);
    if (h && reciente(h.hto)) {
      salida.push({ id: 'hematocrito', nivel: h.progresivo ? 'rojo' : 'ambar', titulo: `Tu hematocrito subió: de ${h.antes.hto}% a ${h.hto.hto}%`,
        texto: h.progresivo ? 'Sigue subiendo entre un análisis y otro. Ve al hospital ahora.' : 'Muestra este análisis a tu médico hoy. Si no puedes, ve al hospital.', fuente: EPI });
    }
    if ((estado.liquidos || []).some(x => x.noTolera && reciente(x) && x.ts <= ahora + 60000)) {
      salida.push({ id: 'no_tolera', nivel: 'rojo', titulo: 'No puedes tomar líquidos o los vomitas',
        texto: 'Ve al hospital ahora.', fuente: EPI });
    }
    return salida;
  }

  /* Los avisos graves no se van solos porque pase el tiempo o llegue un dato
     mejor: siguen hasta que se anota que un médico atendió. */
  function anteriores(estado, ahora) {
    const hasta = x => x.ts <= ahora + 60000;
    const visto = Math.max(0, ...(estado.atenciones || []).filter(a => a.atendido === 'si' && hasta(a)).map(a => a.ts));
    const edad = (estado.ficha || {}).edad;
    const actuales = new Set(avisos(estado, ahora).filter(a => a.nivel === 'rojo').map(a => a.id));
    const ultimos = {};
    const sumar = (id, x, texto) => {
      if (x.ts > visto && hasta(x) && !actuales.has(id) && !(ultimos[id] && ultimos[id].ts >= x.ts)) ultimos[id] = { id, ts: x.ts, texto };
    };
    for (const r of estado.registros || []) {
      if (r.pas != null && r.pad != null) {
        if (r.pas < CIFRAS.pasMinima && (edad == null || edad >= CIFRAS.adulto)) sumar('presion_baja', r, `Presión baja: ${r.pas}/${r.pad}`);
        else if (r.pas - r.pad <= CIFRAS.presionJunta) sumar('presion_junta', r, `Presión con las cifras muy juntas: ${r.pas}/${r.pad}`);
      }
      if (r.llenado != null && r.llenado > CIFRAS.llenadoMaximo) sumar('llenado', r, `Llenado capilar lento: ${r.llenado} s`);
    }
    for (const o of estado.orina || []) {
      if (o.color === 'Rojizo') sumar('orina_rojiza', o, 'Orina rojiza');
      if (o.ml === 0 && o.horas >= 6) sumar('orina_cero', o, '6 horas o más sin orinar');
    }
    for (const x of estado.liquidos || []) if (x.noTolera) sumar('no_tolera', x, 'No podías tomar líquidos o los vomitabas');
    const htos = L.porFecha(estado.lab || []).filter(l => l.hto != null && hasta(l));
    htos.forEach((h, i) => {
      const r = hematocrito({ lab: htos.slice(0, i + 1) }, ahora);
      if (r && r.progresivo) sumar('hematocrito', h, `Hematocrito que subía: ${r.antes.hto}% a ${h.hto}%`);
    });
    return Object.values(ultimos).sort((a, b) => b.ts - a.ts);
  }

  /* Fases según la fiebre, no según el día. Los días 3 al 7 quedan como guía.
     La app no declara la recuperación: eso lo decide el médico. */
  function fase(estado, ahora) {
    const hasta = x => x.ts <= ahora + 60000;
    const conFiebre = r => r.fiebre === 'si' || r.temp >= 38;
    const medidas = L.porFecha(estado.registros || []).filter(r => hasta(r) && (conFiebre(r) || r.fiebre === 'no'));
    const ultimaFiebre = medidas.filter(conFiebre).pop();
    if (!ultimaFiebre) return null;
    const ultima = medidas[medidas.length - 1];
    if (ahora - ultima.ts >= VENTANA) return { tipo: 'sin_datos' };
    const despues = medidas.filter(r => r.ts > ultimaFiebre.ts);
    if (!despues.length) return { tipo: 'febril' };
    if (despues.length < 2) return { tipo: 'una_lectura' };
    const remedio = L.porFecha(estado.remedios || []).filter(hasta).pop();
    const conRemedio = !!remedio && remedio.ts > ultimaFiebre.ts;
    return { tipo: 'critica', conRemedio, horas: Math.max(0, Math.floor((ahora - (conRemedio ? remedio.ts : ultimaFiebre.ts)) / HORA)) };
  }

  /* Remedios anotados en las últimas 24 horas. No hay dosis máxima: la da el médico. */
  const ES_PARACETAMOL = /paracetamol|acetaminofen|panadol/i;
  const ES_ANTIGRIPAL = /antigripal|gripe|resfri/i;
  function remediosDelDia(estado, ahora) {
    const lista = L.porFecha(estado.remedios || []).filter(x => x.ts <= ahora + 60000 && ahora - x.ts < VENTANA);
    const solos = lista.filter(x => ES_PARACETAMOL.test(x.nombre) && !ES_ANTIGRIPAL.test(x.nombre));
    const antigripales = lista.some(x => ES_ANTIGRIPAL.test(x.nombre)) || ES_ANTIGRIPAL.test((estado.ficha || {}).medicamentos || '');
    return { lista, tomas: solos.length, mg: solos.reduce((s, x) => s + (x.mg || 0), 0), sinCantidad: solos.filter(x => !x.mg).length, doble: antigripales && solos.length > 0 };
  }

  /* Lo que el panel del médico suma en la versión de prueba. */
  function graves(estado, ahora) {
    const salida = [];
    const h = hematocrito(estado, ahora);
    if (h && h.progresivo) salida.push({ n: 3, tipo: 'hematocrito seguido', texto: `Hematocrito que sigue subiendo: de ${h.antes.hto}% a ${h.hto.hto}%`, ts: h.hto.ts, clave: 'htop:' + (h.hto.id || h.hto.ts) });
    for (const x of estado.liquidos || []) {
      if (x.noTolera && x.ts <= ahora + 60000) salida.push({ n: 3, tipo: 'no tolera', texto: 'No puede tomar líquidos o los vomita', ts: x.ts, clave: 'tolera:' + (x.id || x.ts) });
    }
    return salida;
  }

  /* Cuando ya bajó la fiebre: qué pide la OPS antes de dar por superado el peligro. */
  const NOTA_ALTA = 'Que se vaya la fiebre no basta. Para dar de alta, la OPS pide, entre otras cosas, 48 horas sin fiebre y sin remedios para la fiebre. Lo decide tu médico.';
  const NOTA_REMEDIO = 'Si ya tomas un remedio recetado, pregunta antes de dejarlo.';
  const SANGRADO_EXTRA = ' También sangre en la orina o heces negras.';

  if (ACTIVO) {
    const s = L.SIGNOS.find(x => x.id === 'sangrado');
    if (s && !s.ayuda.endsWith(SANGRADO_EXTRA)) s.ayuda += SANGRADO_EXTRA;
    /* El dictado pregunta por lo mismo que la ayuda. */
    L.MENCIONES.push(['sangrado', /heces (muy )?negras|(popo|caca|deposicion(es)?) (muy )?negr[ao]s?/]);
  }

  const api = { ACTIVO, CIFRAS, avisos, anteriores, fase, remediosDelDia, graves, NOTA_ALTA, NOTA_REMEDIO, SANGRADO_EXTRA, FUENTES: { NTS, OPS, CDC, EPI } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Provisional = api;
})(typeof window !== 'undefined' ? window : globalThis);
