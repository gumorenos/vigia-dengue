'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const P = require('../public/provisional.js');

const ahora = new Date(2026, 11, 30, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const con = (cambios, edad = 30) => ({ ...L.vacio(), ...cambios, ficha: { ...L.vacio().ficha, edad } });
const ids = (e) => P.avisos(e, ahora).map(a => a.id);
const pa = (pas, pad, hace = 1) => ({ id: 'p' + hace, ts: h(hace), pas, pad });

test('en Node no hay dirección: las reglas en prueba quedan apagadas', () => {
  assert.strictEqual(P.ACTIVO, false);
});
test('sin datos no hay avisos', () => assert.deepStrictEqual(ids(con({})), []));
test('presión máxima menor de 90 en adulto o sin edad', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] })), ['presion_baja']);
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] }, null)), ['presion_baja']);
  assert.deepStrictEqual(ids(con({ registros: [pa(90, 60)] })), []);
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] }, 8)), [], 'en niños no hay cifra todavía');
});
test('cifras juntas (20 o menos) a cualquier edad', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(100, 80)] }, 8)), ['presion_junta']);
  assert.deepStrictEqual(ids(con({ registros: [pa(101, 80)] })), []);
});
test('cuenta la última medida de las 24 horas', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(85, 50, 5), pa(110, 70, 1)] })), []);
  assert.deepStrictEqual(ids(con({ registros: [pa(85, 50, 25)] })), []);
});
test('llenado capilar de más de 2 segundos', () => {
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'a', ts: h(1), llenado: 3 }] })), ['llenado']);
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'a', ts: h(1), llenado: 2 }] })), []);
});
test('orina rojiza de las últimas 24 horas', () => {
  const orina = [{ id: 'a', ts: h(10), color: 'Rojizo', ml: 100 }, { id: 'b', ts: h(1), color: 'Amarillo claro', ml: 200 }];
  assert.deepStrictEqual(ids(con({ orina })), ['orina_rojiza']);
  assert.deepStrictEqual(ids(con({ orina: [{ id: 'a', ts: h(30), color: 'Rojizo', ml: 100 }] })), []);
  assert.deepStrictEqual(ids(con({ orina: [{ id: 'a', ts: h(1), color: 'Marrón', ml: 100 }] })), []);
});
test('hematocrito más alto que el anterior', () => {
  const lab = [{ id: 'a', ts: h(30), hto: 40 }, { id: 'b', ts: h(2), hto: 44 }];
  const a = P.avisos(con({ lab }), ahora);
  assert.deepStrictEqual(a.map(x => [x.id, x.nivel]), [['hematocrito', 'ambar']]);
  assert.deepStrictEqual(ids(con({ lab: [lab[1]] })), [], 'con un solo dato no se compara');
  assert.deepStrictEqual(ids(con({ lab: [{ id: 'a', ts: h(30), hto: 44 }, { id: 'b', ts: h(2), hto: 40 }] })), []);
});
test('cada aviso dice de qué fuente sale', () => {
  const e = con({ registros: [{ ...pa(85, 70), llenado: 4 }] });
  for (const a of P.avisos(e, ahora)) assert.ok(a.fuente && a.titulo && a.texto);
});
