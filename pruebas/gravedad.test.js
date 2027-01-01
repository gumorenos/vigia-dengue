'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const G = require('../public/gravedad.js');

const ahora = new Date(2026, 11, 30, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const con = (cambios = {}, ficha = {}) => ({ ...L.vacio(), registros: [{ id: 'r0', ts: h(1), temp: 37, fiebre: 'no' }], orina: [{ id: 'o0', ts: h(1), ml: 300, horas: 4, color: 'Amarillo claro' }], ...cambios, ficha: { ...L.vacio().ficha, edad: 30, ...ficha } });
const senal = (signo, hace = 1) => ({ id: signo + hace, ts: h(hace), signo });
const nivel = (e, resueltas) => G.clasificar(e, ahora, resueltas).nivel;

test('sin avisos y con datos de hoy: seguimiento programado', () => {
  const s = G.clasificar(con(), ahora);
  assert.deepStrictEqual([s.nivel, s.etiqueta, s.atrasado, G.grupo(s)], [1, 'Seguimiento programado', false, 1]);
});

test('emergencia: falta de aire, manos frías, presión baja o junta y llenado lento', () => {
  assert.strictEqual(nivel(con({ alarmas: [senal('respirar')] })), 4);
  assert.strictEqual(nivel(con({ alarmas: [senal('frio')] })), 4);
  assert.strictEqual(nivel(con({ registros: [{ id: 'p', ts: h(1), pas: 85, pad: 50 }] })), 4);
  assert.strictEqual(nivel(con({ registros: [{ id: 'p', ts: h(1), pas: 100, pad: 80 }] })), 4);
  assert.strictEqual(nivel(con({ registros: [{ id: 'p', ts: h(1), llenado: 3 }] })), 4);
});

test('evaluación inmediata: otra señal de alarma, sin orina, orina rojiza, hematocrito que sube dos veces', () => {
  assert.strictEqual(nivel(con({ alarmas: [senal('sangrado')] })), 3);
  assert.strictEqual(nivel(con({ orina: [{ id: 'o', ts: h(1), ml: 0, horas: 6 }] })), 3);
  assert.strictEqual(nivel(con({ orina: [{ id: 'o', ts: h(1), ml: 200, color: 'Rojizo' }] })), 3);
  const lab = htos => htos.map((hto, i) => ({ id: 'l' + i, ts: h(48 - i * 12), hto }));
  assert.strictEqual(nivel(con({ lab: lab([40, 42, 44]) })), 3);
  assert.strictEqual(nivel(con({ lab: lab([40, 42]) })), 2, 'una sola subida es para hoy');
  assert.strictEqual(nivel(con({ lab: [{ id: 'l', ts: h(2), tgp: 1000 }] })), 3);
});

test('prioritaria hoy: riesgo, dudas, leptospirosis y remedios de riesgo', () => {
  assert.strictEqual(nivel(con({}, { dm: true })), 2);
  assert.strictEqual(nivel(con({ controles: [{ id: 'c', ts: h(1), respuestas: { mareo: 'nose' } }] })), 2);
  assert.strictEqual(nivel(con({}, { exposicion: { ts: h(1), agua: 'si' } })), 2);
  assert.strictEqual(nivel(con({}, { medicamentos: 'ibuprofeno' })), 2);
});

test('no ordena por número de avisos', () => {
  const muchos = G.clasificar(con({ alarmas: [senal('abdomen'), senal('vomitos'), senal('mareo')] }, { dm: true }), ahora);
  const uno = G.clasificar(con({ alarmas: [senal('respirar')] }), ahora);
  assert.ok(uno.nivel > muchos.nivel);
});

test('sin datos al día nunca queda al final', () => {
  const viejo = G.clasificar(con({ registros: [{ id: 'r', ts: h(30), temp: 37, fiebre: 'no' }], orina: [] }, {}), ahora);
  assert.strictEqual(viejo.atrasado, true);
  const nada = G.clasificar({ ...L.vacio() }, ahora);
  assert.strictEqual(nada.ultimo, null);
  const orden = G.GRUPOS.map(g => g.id);
  assert.ok(orden.indexOf(G.grupo({ nivel: 1, atrasado: true })) < orden.indexOf(G.grupo({ nivel: 1, atrasado: false })));
});

test('un aviso no se quita solo: sigue aunque pasen días o llegue un dato mejor', () => {
  const e = con({ registros: [{ id: 'mala', ts: h(50), pas: 85, pad: 50 }, { id: 'buena', ts: h(1), pas: 110, pad: 70 }] });
  assert.strictEqual(nivel(e), 4);
});

test('resuelto por el médico deja de subir; un dato nuevo vuelve a avisar', () => {
  const e = con({ alarmas: [senal('sangrado', 5)] }, { dm: true });
  const { claves } = G.clasificar(e, ahora);
  assert.strictEqual(nivel(e, claves), 2, 'el grupo de riesgo no se resuelve');
  e.alarmas.push(senal('sangrado', 1));
  assert.strictEqual(nivel(e, claves), 3);
});

test('el hematocrito que sigue subiendo sale en un solo renglón', () => {
  const L = require('../public/logica.js'), G = require('../public/gravedad.js');
  const ahora = new Date(2026, 11, 23, 20, 0).getTime();
  const p = { ...L.vacio(), lab: [1, 2, 3].map(d => ({ id: 'h' + d, ts: new Date(2026, 11, 20 + d, 8, 0).getTime(), hto: 38 + 3 * d })) };
  const motivos = G.clasificar(p, ahora).motivos.filter(m => /^Hematocrito/.test(m.texto));
  assert.strictEqual(motivos.length, 1, JSON.stringify(motivos));
  assert.match(motivos[0].texto, /dos análisis seguidos/);
});
