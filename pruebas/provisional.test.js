'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const P = require('../public/provisional.js');

const ahora = new Date(2026, 11, 30, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const con = (cambios, edad = 30) => ({ ...L.vacio(), ...cambios, ficha: { ...L.vacio().ficha, edad } });
/* Los de presión, llenado y orina rojiza ya están en la app publicada. */
const ids = (e) => [...L.avisosGraves(e, ahora), ...P.avisos(e, ahora)].map(a => a.id);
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
test('hematocrito: subida aislada se ve hoy; la progresiva manda ir ya', () => {
  const an = (hace, hto) => ({ id: 'h' + hace, ts: h(hace), hto });
  const ver = (...lab) => P.avisos(con({ lab }), ahora).map(x => [x.id, x.nivel]);
  assert.deepStrictEqual(ver(an(5, 40), an(2, 44)), [['hematocrito', 'ambar']]);
  assert.deepStrictEqual(ver(an(8, 40), an(2, 44)), [['hematocrito', 'rojo']], '6 horas entre uno y otro');
  assert.deepStrictEqual(ver(an(5, 38), an(3, 40), an(2, 44)), [['hematocrito', 'rojo']], 'dos subidas seguidas');
  assert.deepStrictEqual(ver(an(2, 44)), [], 'con un solo dato no se compara');
  assert.deepStrictEqual(ver(an(30, 44), an(2, 40)), []);
});

test('lo grave sigue hasta que se anota que un médico atendió', () => {
  const registros = [pa(85, 50, 30), pa(110, 70, 1)];
  const ver = extra => P.anteriores(con({ registros, ...extra }), ahora).map(x => x.id);
  assert.deepStrictEqual(ids(con({ registros })), [], 'la última medida está bien');
  assert.deepStrictEqual(ver(), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: [{ id: 'a', ts: h(2), atendido: 'no' }] }), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: [{ id: 'a', ts: h(40), atendido: 'si' }] }), ['presion_baja'], 'la atención fue antes');
  assert.deepStrictEqual(ver({ atenciones: [{ id: 'a', ts: h(2), atendido: 'si' }] }), []);
});
test('lo que ya se avisa no se repite como anterior', () => {
  assert.deepStrictEqual(P.anteriores(con({ registros: [pa(85, 50, 1)] }), ahora), []);
});

test('fases según la fiebre', () => {
  const m = (hace, fiebre, temp) => ({ id: 'm' + hace, ts: h(hace), fiebre, temp });
  const ver = (registros, remedios) => P.fase(con({ registros, remedios }), ahora);
  assert.strictEqual(ver([m(2, 'no', 36.8)]), null, 'sin fiebre anotada no hay fase');
  assert.deepStrictEqual(ver([m(2, 'si', 39)]), { tipo: 'febril' });
  assert.deepStrictEqual(ver([m(30, 'si', 39)]), { tipo: 'sin_datos' });
  assert.deepStrictEqual(ver([m(10, 'si', 39), m(2, 'no', 37)]), { tipo: 'una_lectura' });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)]), { tipo: 'critica', conRemedio: false, horas: 40 });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)], [{ id: 'r', ts: h(22), nombre: 'Paracetamol' }]), { tipo: 'critica', conRemedio: true, horas: 22 });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(30, 'no', 38), m(2, 'no', 37)]), { tipo: 'una_lectura' }, '38,0 cuenta como fiebre');
});

test('no poder tomar líquidos manda ir ya', () => {
  assert.deepStrictEqual(ids(con({ liquidos: [{ id: 'a', ts: h(1), ml: 0, noTolera: true }] })), ['no_tolera']);
});

test('paracetamol de las últimas 24 horas, sin dosis máxima', () => {
  const remedios = [{ id: 'a', ts: h(30), nombre: 'Paracetamol', mg: 500 }, { id: 'b', ts: h(10), nombre: 'Paracetamol', mg: 500 }, { id: 'c', ts: h(2), nombre: 'Panadol' }];
  const r = P.remediosDelDia(con({ remedios }), ahora);
  assert.deepStrictEqual([r.tomas, r.mg, r.sinCantidad, r.doble], [2, 500, 1, false]);
  assert.strictEqual(P.remediosDelDia(con({ remedios: [...remedios, { id: 'd', ts: h(1), nombre: 'Antigripal X' }] }), ahora).doble, true);
});

test('los remedios y el «no pude tomar» se guardan y se borran bien', () => {
  const D = require('../public/datos.js');
  const e = D.limpiarPaciente(con({ remedios: [{ id: 'a1', ts: h(1), nombre: 'Paracetamol', mg: 500, otro: 'x' }], liquidos: [{ id: 'b1', ts: h(1), ml: 0, noTolera: true }] }));
  assert.deepStrictEqual(e.remedios, [{ id: 'a1', ts: h(1), nombre: 'Paracetamol', mg: 500 }]);
  assert.strictEqual(e.liquidos[0].noTolera, true);
  L.quitarAnotacion(e, 'remedios', 'a1', ahora);
  assert.deepStrictEqual(D.limpiarPaciente(e).remedios, []);
});

test('cada aviso dice de qué fuente sale', () => {
  const e = con({ registros: [{ ...pa(85, 70), llenado: 4 }] });
  for (const a of P.avisos(e, ahora)) assert.ok(a.fuente && a.titulo && a.texto);
});

test('una vitamina o el suero no cuentan como remedio que baja la fiebre', () => {
  const m = (hace, fiebre, temp) => ({ id: 'm' + hace, ts: h(hace), fiebre, temp });
  const registros = [m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)];
  const ver = nombre => P.fase(con({ registros, remedios: [{ id: 'r', ts: h(22), nombre }] }), ahora).conRemedio;
  assert.deepStrictEqual(['Vitamina C', 'Suero oral'].map(ver), [false, false]);
  assert.deepStrictEqual(['Paracetamol', 'Kitadol', 'Vitamina C con paracetamol'].map(ver), [true, true, true]);
});

test('la hoja y el texto para el médico llevan remedios y «no tolera»', () => {
  globalThis.window = { Logica: L };
  require('../public/vistas.js');
  const p = { ...con({ remedios: [{ id: 'r', ts: h(2), nombre: 'Paracetamol', mg: 500 }], liquidos: [{ id: 'q', ts: h(1), ml: 0, noTolera: true }] }), id: 'p1' };
  p.ficha.inicio = '2026-12-28';
  const hoja = JSON.stringify(globalThis.window.Vistas.modeloHoja(p, ahora));
  assert.match(hoja, /Remedios tomados/);
  assert.match(hoja, /Paracetamol 500 mg/);
  assert.match(hoja, /No toleró/);
  assert.match(L.resumenTexto(p, ahora), /Remedios tomados[\s\S]*Paracetamol · 500 mg/);
  assert.match(L.resumenTexto(p, ahora), /No pudo tomar líquidos o los vomitó/);
});

test('tope de paracetamol: adultos de más de 50 kg a 3 g y niños a 60 mg por kilo', () => {
  const toma = mg => [{ id: 'a', ts: h(2), nombre: 'Paracetamol', mg }];
  const t = (mg, ficha) => P.topeParacetamol({ ...L.vacio(), remedios: toma(mg), ficha: { ...L.vacio().ficha, ...ficha } }, ahora);
  assert.strictEqual(t(2999, { edad: 40, peso: 70 }), null);
  assert.strictEqual(t(3000, { edad: 40, peso: 70 }).porKilo, false);
  assert.strictEqual(t(3000, { edad: 40, peso: 50 }), null);
  assert.strictEqual(t(3000, { edad: 40 }), null);
  assert.strictEqual(t(1200, { edad: 6, peso: 20 }).tope, 1200);
  assert.strictEqual(t(1199, { edad: 6, peso: 20 }), null);
  assert.strictEqual(t(600, { edad: 0, edadMeses: 2, peso: 5 }), null);
  assert.strictEqual(t(1200, { edad: 6, peso: 20, higado: true }), null);
});
