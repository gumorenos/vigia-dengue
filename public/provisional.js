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
    const htos = L.porFecha(estado.lab || []).filter(l => l.hto != null && l.ts <= ahora + 60000);
    const hto = htos[htos.length - 1], antes = htos[htos.length - 2];
    if (reciente(hto) && antes && hto.hto > antes.hto) {
      salida.push({ id: 'hematocrito', nivel: 'ambar', titulo: `Tu hematocrito subió: de ${antes.hto}% a ${hto.hto}%`,
        texto: 'Muestra este análisis a tu médico hoy. Si no puedes, ve al hospital.', fuente: NTS });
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

  const api = { ACTIVO, CIFRAS, avisos, NOTA_ALTA, NOTA_REMEDIO, SANGRADO_EXTRA, FUENTES: { NTS, OPS, CDC } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Provisional = api;
})(typeof window !== 'undefined' ? window : globalThis);
