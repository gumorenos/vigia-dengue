/* Orden de pacientes en el panel del médico, por gravedad y no por
   número de avisos, como lo describió el epidemiólogo que revisó la app. Usa solo
   lo que el paciente anotó. Falta validarlo: no reemplaza la evaluación.

   Los avisos no se quitan solos porque pase el tiempo o llegue un dato mejor:
   siguen hasta que el médico anota que ya evaluó al paciente. */
(function (raiz) {
  'use strict';
  const nodo = typeof module !== 'undefined' && module.exports;
  const L = nodo ? require('./logica.js') : raiz.Logica;
  /* El panel sigue en prueba: estas reglas solo suman ahí. */
  const P = nodo ? require('./provisional.js') : raiz.Provisional;

  const NIVELES = { 4: 'Emergencia', 3: 'Evaluación inmediata', 2: 'Prioritaria hoy', 1: 'Seguimiento programado' };
  const DIA = 24 * 3600000;
  /* Disnea y manos o pies fríos (mala circulación). El resto de señales de alarma
     van a evaluación inmediata. La app no pregunta cuánto sangra. */
  const SIGNOS_DE_EMERGENCIA = ['respirar', 'frio'];
  const LABS_GRAVES = 1000; // TGO o TGP, según el epidemiólogo

  /* Todo lo que pide atención. Las que llevan `clave` se pueden dar por resueltas. */
  function alertas(estado, ahora) {
    const f = estado.ficha || {};
    const salida = [];
    const pasado = lista => L.porFecha(lista || []).filter(x => L.yaPaso(x, ahora));
    const sumar = (n, tipo, texto, x, clave) => salida.push({ n, tipo, texto, ts: x ? x.ts : null, clave: clave || null });
    const de = (tipo, x) => `${tipo}:${x.id || x.ts}`;

    for (const a of L.senales(estado)) {
      sumar(SIGNOS_DE_EMERGENCIA.includes(a.signo) ? 4 : 3, 'signo ' + a.signo,
        L.nombreSigno(a.signo) + (a.porRevisar ? ' (revisar)' : ''), a, `${de('signo', a)}:${a.signo}`);
    }

    const c = L.CIFRAS;
    for (const r of pasado(estado.registros)) {
      if (r.pas != null && r.pad != null) {
        if (r.pas < c.pasMinima && (f.edad == null || f.edad >= c.adulto)) sumar(4, 'presion baja', `Presión baja: ${r.pas}/${r.pad}`, r, de('presion', r));
        else if (r.pas - r.pad <= c.presionJunta) sumar(4, 'presion junta', `Presión con las dos cifras muy juntas: ${r.pas}/${r.pad}`, r, de('presion', r));
      }
      if (r.llenado != null && r.llenado > c.llenadoMaximo) sumar(4, 'llenado', `Llenado capilar lento: ${r.llenado} s`, r, de('llenado', r));
    }

    /* El mismo «ve al hospital ahora» que ve la familia. */
    for (const g of L.datosGraves(estado, ahora)) if (g.id === 'fiebre_lactante') sumar(3, 'fiebre lactante', g.titulo, g.dato, de('lactante', g.dato));

    const orinas = pasado(estado.orina);
    for (const o of orinas) {
      if (o.color === 'Rojizo') sumar(3, 'orina rojiza', 'Anotó orina rojiza', o, de('rojiza', o));
      if (o.ml === 0) sumar(3, 'orina cero', 'Anotó que no orinó (0 mL)', o, de('cero', o));
    }
    const dos = orinas.filter(o => o.color).slice(-2);
    if (dos.length === 2 && dos.every(o => o.color === 'Marrón')) sumar(2, 'orina marron', 'Orina marrón en las dos últimas anotaciones', dos[1], de('marron', dos[1]));

    const labs = pasado(estado.lab);
    const htos = labs.filter(l => l.hto != null);
    htos.forEach((h, i) => {
      if (!i || h.hto <= htos[i - 1].hto) return;
      const seguidos = i > 1 && htos[i - 1].hto > htos[i - 2].hto;
      if (seguidos) sumar(3, 'hematocrito seguido', `Hematocrito sube en dos análisis seguidos: ${htos[i - 2].hto}%, ${htos[i - 1].hto}%, ${h.hto}%`, h, de('hto', h));
      else sumar(2, 'hematocrito', `Hematocrito subió: de ${htos[i - 1].hto}% a ${h.hto}%`, h, de('hto', h));
    });
    for (const l of labs) {
      if (l.tgo >= LABS_GRAVES || l.tgp >= LABS_GRAVES) sumar(3, 'transaminasas', `TGO o TGP de ${Math.max(l.tgo || 0, l.tgp || 0)}`, l, de('tg', l));
    }

    const dudas = pasado(estado.controles).filter(x => Object.values(x.respuestas || {}).includes('nose')).pop();
    if (dudas) sumar(2, 'dudas', 'Tiene dudas sobre señales de alarma', dudas, de('dudas', dudas));
    const fiebre = L.estadoFiebre(estado, ahora).tipo;
    if (fiebre === 'revisar') sumar(2, 'fiebre', 'Temperatura y fiebre no coinciden: revisar');
    if (fiebre === 'bajo') sumar(2, 'fiebre', 'La fiebre bajó hoy');
    if (fiebre === 'despues') sumar(2, 'fiebre', 'Sin fiebre hoy, después de haber tenido');
    if (fiebre === 'con_fiebre') sumar(1, 'fiebre', 'Con fiebre hoy');
    /* Sin orina anotada no es lo mismo que no orinar: se pide confirmar. */
    const orina = L.avisoOrina(estado, ahora);
    if (orina && (orina.tipo === 'atraso' || orina.tipo === 'hueco')) sumar(2, 'sin orina', '6 h o más sin anotar orina: confirmar');
    if (orina && orina.tipo === 'nose') sumar(2, 'sin orina', 'No sabe si orinó: confirmar');

    const malos = [...(L.mencionaMetamizol(f.medicamentos) ? ['metamizol'] : []), ...L.medicamentosAEvitar(f.medicamentos)];
    if (malos.length) sumar(2, 'medicamentos', 'Anotó ' + malos.join(', '), null, 'medicamentos:' + malos.join(','));
    if (L.ictericia(f.exposicion)) sumar(3, 'ictericia', 'Anotó piel u ojos amarillos', null, 'amarillo:' + (f.exposicion.ts || 0));
    if (L.exposicionLepto(f.exposicion)) sumar(2, 'lepto', 'Posible exposición a leptospirosis', null, 'lepto:' + (f.exposicion.ts || 0));
    const riesgo = L.motivosRiesgo(f);
    if (riesgo.length) sumar(2, 'riesgo', 'Grupo de riesgo: ' + riesgo.join(', '));
    if (P && P.PRUEBA) salida.push(...P.graves(estado, ahora));
    /* No suben el nivel: son datos que conviene mirar. */
    const sinIr = L.textoCitaVencida(estado, ahora);
    if (sinIr) sumar(1, 'cita', sinIr);
    if (L.hayFuturas(estado, ahora)) sumar(1, 'fecha', 'Hay anotaciones con una fecha que todavía no llega: revisarlas');
    return salida;
  }

  /* Un vaso anotado o un «no me atendieron» no dicen cómo sigue la persona. */
  const DE_SALUD = ['registros', 'orina', 'lab', 'controles', 'alarmas', 'vomitos'];
  function ultimaAnotacion(estado, ahora, listas) {
    const tiempos = (listas || [...DE_SALUD, 'liquidos', 'atenciones']).flatMap(k => (estado[k] || []).filter(x => L.yaPaso(x, ahora)).map(x => x.ts));
    return tiempos.length ? Math.max(...tiempos) : null;
  }

  /* `resueltas`: claves que el médico ya dio por resueltas. */
  function clasificar(estado, ahora, resueltas) {
    const vistas = new Set(resueltas || []);
    const pendientes = alertas(estado, ahora).filter(a => !a.clave || !vistas.has(a.clave));
    /* Un renglón por tipo de aviso, con el dato más nuevo. */
    const porTipo = new Map();
    for (const a of pendientes) {
      const antes = porTipo.get(a.tipo);
      if (!antes || (a.ts || 0) >= (antes.ts || 0)) porTipo.set(a.tipo, a);
    }
    /* La subida sostenida ya cuenta la última subida: no se repite en dos renglones. */
    const seguido = porTipo.get('hematocrito seguido'), simple = porTipo.get('hematocrito');
    if (seguido && simple && (seguido.ts || 0) >= (simple.ts || 0)) porTipo.delete('hematocrito');
    const motivos = [...porTipo.values()].sort((a, b) => b.n - a.n || (b.ts || 0) - (a.ts || 0))
      .map(({ n, texto, ts }) => ({ n, texto, ts }));
    const nivel = Math.max(1, ...motivos.map(m => m.n));
    const ultimo = ultimaAnotacion(estado, ahora);
    const deSalud = ultimaAnotacion(estado, ahora, DE_SALUD);
    const atrasado = deSalud === null || ahora - deSalud > DIA;
    return { nivel, etiqueta: nivel === 1 && atrasado ? 'Sin datos al día' : NIVELES[nivel], motivos, ultimo, atrasado,
      claves: pendientes.filter(a => a.clave).map(a => a.clave) };
  }

  /* Grupos de la lista, de arriba abajo. Quien no tiene datos al día nunca queda
     al final: va antes del seguimiento programado. */
  const GRUPOS = [
    { id: 4, titulo: NIVELES[4] }, { id: 3, titulo: NIVELES[3] }, { id: 2, titulo: NIVELES[2] },
    { id: 0, titulo: 'Datos insuficientes o no actualizados' }, { id: 1, titulo: NIVELES[1] }
  ];
  const grupo = s => (s.nivel >= 2 ? s.nivel : s.atrasado ? 0 : 1);

  const api = { NIVELES, GRUPOS, grupo, alertas, clasificar };
  if (nodo) module.exports = api;
  else raiz.Gravedad = api;
})(typeof window !== 'undefined' ? window : globalThis);
