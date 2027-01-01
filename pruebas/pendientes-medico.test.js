'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
const P = require('../public/provisional.js');

const ahora = new Date(2027, 0, 10, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const estado = extra => ({ ...L.vacio(), ...extra });

test('la fecha de nacimiento da los meses cumplidos', () => {
  assert.strictEqual(L.mesesCumplidos('2026-10-10', ahora), 3);
  assert.strictEqual(L.mesesCumplidos('2026-10-11', ahora), 2);
  assert.strictEqual(L.mesesCumplidos('2027-02-01', ahora), null);
  assert.deepStrictEqual(L.conEdad({ nacimiento: '2026-11-01', edad: 30 }, ahora), { nacimiento: '2026-11-01', edad: 0, edadMeses: 2 });
  assert.deepStrictEqual(L.conEdad({ nacimiento: '2022-01-01', edadMeses: 5 }, ahora), { nacimiento: '2022-01-01', edad: 5 });
  assert.deepStrictEqual(L.conEdad({ edad: 30 }, ahora), { edad: 30 });
});

test('un bebé menor de 3 meses por fecha de nacimiento con fiebre manda al hospital', () => {
  const e = estado({ ficha: { nacimiento: '2026-11-20' }, registros: [{ id: 'a', ts: h(1), temp: 38.2 }] });
  assert.ok(L.datosGraves(e, ahora).some(g => g.id === 'fiebre_lactante'));
});

test('lo anotado sobre el remedio para la fiebre se conserva y sale en el resumen', () => {
  const p = D.limpiarPaciente({ ficha: { nacimiento: '2026-12-01' }, registros: [{ id: 'a', ts: h(1), fiebre: 'no', temp: 37, bajar: 'si' }, { id: 'b', ts: h(2), fiebre: 'no', bajar: 'quizás' }] });
  assert.strictEqual(p.ficha.nacimiento, '2026-12-01');
  assert.strictEqual(p.registros[0].bajar, 'si');
  assert.ok(!('bajar' in p.registros[1]));
  assert.match(L.resumenTexto(p, ahora), /tomó algo para la fiebre/);
});

test('el resumen pone primero lo importante', () => {
  const e = estado({
    ficha: { medicamentos: 'warfarina, ibuprofeno' },
    registros: [{ id: 'a', ts: h(2), pas: 85, pad: 60 }],
    alarmas: [{ id: 'b', ts: h(1), signo: L.SIGNOS[0].id }]
  });
  const t = L.resumenTexto(e, ahora);
  const bloque = t.slice(t.indexOf('LO IMPORTANTE'), t.indexOf('\nSeñales de alarma:'));
  assert.match(bloque, /Señales de alarma anotadas/);
  assert.match(bloque, /Presión baja: 85\/60/);
  assert.match(bloque, /aclaran la sangre/);
  assert.match(bloque, /ibuprofeno/);
  assert.ok(!L.resumenTexto(estado({}), ahora).includes('LO IMPORTANTE'));
});

test('en prueba: una toma con remedio para la fiebre reinicia las horas, y el resumen las dice', () => {
  const e = estado({
    registros: [{ id: 'a', ts: h(30), temp: 39 }, { id: 'b', ts: h(20), fiebre: 'no' }, { id: 'c', ts: h(5), fiebre: 'no', bajar: 'si' }],
    remedios: [{ id: 'r', ts: h(3), nombre: 'Paracetamol', mg: 500 }]
  });
  assert.deepStrictEqual(P.fase({ ...e, remedios: [] }, ahora), { tipo: 'critica', conRemedio: true, horas: 5 });
  const lineas = P.destacados(e, ahora).map(x => x.texto).join('\n');
  assert.match(lineas, /3 h desde la última fiebre o remedio/);
  assert.match(lineas, /Paracetamol 500 mg/);
});

test('el mensaje para la familia no dice la enfermedad y tiene traducción', () => {
  const L = require('../public/logica.js');
  const I = require('../public/idioma.js');
  assert.ok(L.AVISO_FAMILIA.includes('hospital'));
  assert.ok(!/dengue/i.test(L.AVISO_FAMILIA));
  assert.notEqual(I.traducir(L.AVISO_FAMILIA), L.AVISO_FAMILIA);
});
