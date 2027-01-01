'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
const G = require('../public/gravedad.js');

const ahora = new Date(2027, 0, 1, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const con = (cambios, ficha) => ({ ...L.vacio(), ...cambios, ficha: { ...L.vacio().ficha, ...ficha } });

test('38,0 °C cuenta como fiebre', () => {
  assert.deepStrictEqual(L.fiebreDudosa({ ts: h(1), temp: 38, fiebre: 'no' }, []), { temp: 38, marcado: true });
  assert.strictEqual(L.fiebreDudosa({ ts: h(1), temp: 37.9, fiebre: 'no' }, []), null);
  assert.strictEqual(L.estadoFiebre(con({ registros: [{ id: 'a', ts: h(1), temp: 38 }] }), ahora).tipo, 'revisar');
});

test('6 h sin orinar solo se da por confirmado si se anotó así', () => {
  const uno = orina => L.avisoOrina(con({ orina }), ahora);
  assert.strictEqual(uno([{ id: 'a', ts: h(1), ml: 0, horas: 6 }]).confirmado, true);
  assert.strictEqual(uno([{ id: 'a', ts: h(1), ml: 0, horas: 2 }]).confirmado, false);
  assert.strictEqual(uno([{ id: 'a', ts: h(8), ml: 200 }]).tipo, 'atraso');
});

test('«no sé» no cuenta como orina ni como que no orinó', () => {
  const nose = { id: 'b', ts: h(1), ml: null, horas: null, nose: true };
  assert.strictEqual(L.avisoOrina(con({ orina: [{ id: 'a', ts: h(3), ml: 200 }, nose] }), ahora).tipo, 'nose');
  assert.strictEqual(L.avisoOrina(con({ orina: [{ id: 'a', ts: h(7), ml: 200 }, nose] }), ahora).tipo, 'atraso');
  assert.strictEqual(L.avisoOrina(con({ orina: [nose] }), ahora).tipo, 'nose');
  assert.strictEqual(L.avisoOrina(con({ orina: [{ id: 'a', ts: h(2), ml: 0, horas: 6 }, nose] }), ahora).tipo, 'cero');
  assert.strictEqual(L.textoOrina(nose), 'no sabe si orinó');
  const p = D.limpiarPaciente({ id: 'pac1', ficha: {}, orina: [{ ...nose, ml: 50 }] });
  assert.deepStrictEqual([p.orina[0].nose, p.orina[0].ml], [true, null]);
  assert.strictEqual(G.clasificar(con({ orina: [nose] }), ahora).nivel, 2);
});

test('los antecedentes nuevos ponen en el grupo de riesgo y se guardan', () => {
  const ficha = Object.fromEntries(L.OTROS_RIESGOS.map(([k]) => [k, true]));
  assert.strictEqual(L.motivosRiesgo(ficha).length, 6);
  assert.strictEqual(L.antecedentes(ficha).length, 6);
  const p = D.limpiarPaciente({ id: 'pac1', ficha: { rinon: true, anticoagulante: 'sí' } });
  assert.deepStrictEqual([p.ficha.rinon, p.ficha.anticoagulante, p.ficha.higado], [true, false, false]);
});

test('piel u ojos amarillos va a evaluación inmediata', () => {
  assert.strictEqual(L.ictericia({ amarillo: 'si' }), true);
  assert.strictEqual(L.ictericia({ amarillo: 'no' }), false);
  assert.strictEqual(G.clasificar(con({}, { exposicion: { ts: h(1), amarillo: 'si' } }), ahora).nivel, 3);
  assert.match(L.lineaLepto({ amarillo: 'si' }), /piel u ojos amarillos/);
});

test('vómitos y sangre en el vómito dicen su criterio', () => {
  const ayuda = id => L.SIGNOS.find(s => s.id === id).ayuda;
  assert.match(ayuda('vomitos'), /3 o más en 1 hora, o 4 o más en 6 horas/);
  assert.match(ayuda('sangrado'), /en el vómito/);
});

test('menor de 3 meses con 38 °C o más es emergencia; a los 3 meses ya no', () => {
  const p = (edadMeses, temp) => con({ registros: [{ id: 'a', ts: h(1), temp }] }, { edad: '0', edadMeses });
  const ids = (x) => L.avisosGraves(x, ahora).map(g => g.id);
  assert.ok(ids(p(2, 38)).includes('fiebre_lactante'));
  assert.ok(!ids(p(2, 37.9)).includes('fiebre_lactante'));
  assert.ok(!ids(p(3, 39)).includes('fiebre_lactante'));
  assert.ok(!ids(p(null, 39)).includes('fiebre_lactante'));
});

test('el remedio que aclara la sangre se reconoce por la casilla o por el nombre', () => {
  assert.strictEqual(L.aclaraLaSangre({ anticoagulante: true }), true);
  assert.strictEqual(L.aclaraLaSangre({ medicamentos: 'Warfarina 5 mg' }), true);
  assert.strictEqual(L.aclaraLaSangre({ medicamentos: 'losartán' }), false);
  assert.strictEqual(L.aclaraLaSangre(null), false);
});

test('las convulsiones y la barriga hinchada entran en la ayuda de sus preguntas', () => {
  const ayuda = id => L.SIGNOS.find(s => s.id === id).ayuda;
  assert.match(ayuda('sueno'), /convulsiones/);
  assert.match(ayuda('abdomen'), /se hinchó de golpe/);
});
