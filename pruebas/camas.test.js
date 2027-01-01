'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/camas.js');
const H = require('../public/hospitales.js');
const lector = () => import('../lector-camas/worker.mjs').then(m => m.default);

const lectura = (mas = {}) => ({
  leido: '2026-12-31T13:00:00.000Z', corte: '2026-12-30',
  hosp: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [1000 + i, [1, 2, '2026-12-30']])),
  uviclin: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [1000 + i, [1, 2, '2026-12-30']])),
  ...mas
});
const fila = [];
fila[12] = [3, 10]; fila[13] = 0; fila[14] = 1000;

test('solo se acepta una lectura completa y no anterior a la de la app', () => {
  assert.ok(C.sirve(lectura(), '2026-12-29'));
  assert.ok(!C.sirve(null, '2026-12-29'));
  assert.ok(!C.sirve(lectura({ corte: '2026-12-28' }), '2026-12-29'));
  assert.ok(!C.sirve(lectura({ hosp: {} }), '2026-12-29'));
  assert.ok(!C.sirve(lectura({ leido: 'ayer' }), '2026-12-29'));
});
test('cada cifra lleva su fecha; sin lectura, la de la app', () => {
  assert.deepStrictEqual(C.de(fila, lectura(), '2026-12-29'), { dengue: [1, 2, '2026-12-30'], hosp: [1, 2, '2026-12-30'] });
  assert.deepStrictEqual(C.de(fila, null, '2026-12-29'), { dengue: null, hosp: [3, 10, '2026-12-29'] });
});
test('una cifra rara no se muestra', () => {
  for (const mala of [[5, 2, '2026-12-30'], [-1, 2, '2026-12-30'], ['<b>', 2, '2026-12-30'], [1, 2, '"><img>']])
    assert.strictEqual(C.de(fila, lectura({ hosp: { 1000: mala } }), '2026-12-29').hosp, null);
});
test('avisa cuando el dato tiene más de dos días', () => {
  assert.ok(!C.vieja('2026-12-29', '2026-12-31'));
  assert.ok(C.vieja('2026-12-28', '2026-12-31'));
});
test('la lista y el lector usan el mismo código de establecimiento', () => {
  const ayacucho = H.lista.find(x => x[3] === 'Hospital Regional de Ayacucho Miguel Ángel Mariscal Llerena');
  assert.strictEqual(ayacucho[14], 35125);
});

test('el lector descifra la tabla comprimida del tablero', async () => {
  const { _interno: w } = await lector();
  const dia = Date.parse('2026-12-30T00:00:00Z');
  const respuesta = { results: [{ result: { data: { dsr: { DS: [{ IC: true, ValueDicts: { D0: ['3543-III-1-HOSPITAL', '12-II-1-OTRO'] }, PH: [{ DM0: [
    { S: [{ DN: 'D0' }, {}, {}, {}], C: [0, dia, 10, 4] },
    { C: [1, 8], R: 6 },
    { C: [1, dia - 86400e3, 9], 'Ø': 8 }
  ] }] }] } } } }] };
  const filas = w.decodificar(respuesta);
  assert.deepStrictEqual(filas[1], ['12-II-1-OTRO', dia, 10, 8]);
  assert.deepStrictEqual(w.ultimos(filas), { 35125: [6, 10, '2026-12-30'], 12: [2, 10, '2026-12-30'] });
  assert.throws(() => w.decodificar({}), /no entregó/);
});
test('el lector no reemplaza el dato bueno por uno incompleto o más antiguo', async () => {
  const { _interno: w } = await lector();
  const muchos = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, [1, 2, '2026-12-30']]));
  const bueno = { corte: '2026-12-30', hosp: muchos(120), uviclin: muchos(50) };
  assert.strictEqual(w.revisar(bueno, null), bueno);
  assert.throws(() => w.revisar({ ...bueno, hosp: muchos(5) }, null), /muy pocos/);
  assert.throws(() => w.revisar(bueno, { corte: '2026-12-31' }), /anterior/);
});

test('sin las camas ocupadas o sin fecha, el lector no dice que todas están libres', async () => {
  const { _interno: w } = await lector();
  const ayer = Date.parse('2026-12-29T00:00:00Z'), hoy = Date.parse('2026-12-30T00:00:00Z');
  assert.deepStrictEqual(w.ultimos([['12-HOSPITAL', hoy, 10, null], ['13-HOSPITAL', null, 10, 4]]), {});
  assert.deepStrictEqual(w.ultimos([['12-HOSPITAL', ayer, 10, 4], ['12-HOSPITAL', hoy, 10, undefined]]), { 12: [6, 10, '2026-12-29'] });
  assert.deepStrictEqual(w.ultimos([['12-HOSPITAL', hoy, 10, 0]]), { 12: [10, 10, '2026-12-30'] });
});
