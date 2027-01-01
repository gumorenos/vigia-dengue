'use strict';
const test = require('node:test');
const assert = require('node:assert');
const H = require('../public/hospitales.js');
const herramienta = require('../herramientas/hospitales.js');

test('la lista tiene todas las unidades de dengue vigentes, con su fecha', () => {
  assert.strictEqual(H.registro, '2026-11-30');
  assert.strictEqual(H.tablero, '2026-12-29');
  assert.strictEqual(H.lista.filter(x => x[10]).length, 89); // una de las 90 está de baja en el registro
  assert.ok(H.lista.length > 250);
});
test('no lista el establecimiento que el registro marca de baja', () => {
  assert.ok(!H.lista.some(x => x[0] === 'Piura' && /^Centro de Salud Castilla$/.test(x[3])));
});
test('cada fila está completa y los teléfonos se pueden marcar', () => {
  for (const x of H.lista) {
    assert.strictEqual(x.length, 16);
    assert.ok(Number.isInteger(x[14]) && x[14] > 0, x[3]);
    for (const c of [x[12], x[13]]) if (c) assert.ok(c[1] > 0 && c[0] >= 0 && c[0] <= c[1], x[3]);
    assert.match(x[15], /^(I-[1-4]|II-[12E]|III-[12E])$/, x[3]);
    assert.ok(x[0] && x[2] && x[3], x.join('|'));
    assert.match(x[7], /^(\d{9})?$/, x[3]);
    if (x[8]) assert.ok(x[8] < 0.5 && x[8] > -19 && x[9] < -68 && x[9] > -82, x[3]);
  }
});
test('las camas son las del tablero, y «Departamental» no cuenta como hospital de salud mental', () => {
  const uno = nombre => H.lista.find(x => x[3] === nombre);
  assert.deepStrictEqual(uno('Hospital de Apoyo Departamental Cusco').slice(12, 14), [[73, 290], 0]);
  assert.deepStrictEqual(uno('Hospital Departamental de Huancavelica').slice(12, 14), [[54, 101], 0]);
  assert.deepStrictEqual(uno('Hospital Regional de Ayacucho Miguel Ángel Mariscal Llerena')[12], [60, 225]);
  assert.strictEqual(H.lista.filter(x => x[12]).length, 141);
  assert.strictEqual(H.lista.filter(x => x[13]).length, 89);
});
test('el teléfono se arma con el código de la región', () => {
  const t = herramienta.telefono;
  assert.strictEqual(t('771159', 'AMAZONAS'), '041771159');
  assert.strictEqual(t('(01) 471-4545 / 999', 'LIMA'), '014714545');
  assert.strictEqual(t('+51 970935640', 'PIURA'), '970935640');
  assert.strictEqual(t('000000', 'PIURA'), '');
});


const D = require('../public/distritos.js');
const U = require('../public/ubicacion.js');
const V_limites = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../public/limites.json'), 'utf8'));

test('cada establecimiento tiene un distrito de la lista, para poder buscarlo a mano', () => {
  const por = new Map(D.map(d => [d[0], d]));
  for (const x of H.lista) {
    const d = por.get(x[11]);
    assert.ok(d, x[3]);
    assert.deepStrictEqual([x[0], x[1], x[2]], [d[1], d[2], d[3]], x[3]);
  }
});
test('el GPS da el distrito, sin salir del celular', () => {
  const nombre = (lat, lon) => { const d = D.find(x => x[0] === U.distritoDe(lat, lon, V_limites)); return d && d.slice(1).join('/'); };
  assert.strictEqual(nombre(-12.0464, -77.0300), 'Lima/Lima/Lima');
  assert.strictEqual(nombre(-5.1945, -80.6328), 'Piura/Piura/Piura');
  assert.strictEqual(nombre(-3.7437, -73.2516), 'Loreto/Maynas/Iquitos');
  assert.strictEqual(U.distritoDe(-33.45, -70.66, V_limites), null);
});
test('los límites traen todos los distritos de la lista', () => {
  const con = new Set(V_limites.distritos.map(d => d[0]));
  assert.deepStrictEqual(D.filter(d => !con.has(d[0])), []);
});
