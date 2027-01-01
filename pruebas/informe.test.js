'use strict';
/* Casos del informe «Revisión médica y seguridad» (1 de enero de 2027). */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const G = require('../public/gravedad.js');
const I = require('../public/idioma.js');
globalThis.window = { Logica: L };
require('../public/vistas.js');
const V = globalThis.window.Vistas;

const ahora = new Date(2027, 0, 5, 15, 0).getTime();
const HORA = 3600000;
const h = n => ahora - n * HORA;
const con = (extra = {}, ficha = {}) => ({ ...L.vacio(), id: 'p1', ...extra, ficha: { ...L.vacio().ficha, edad: 30, inicio: '2027-01-02', ...ficha } });
const ids = p => L.avisosGraves(p, ahora).map(a => a.id);
const todoNo = ts => ({ id: 'c1', ts, respuestas: Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no'])) });

test('remedios: los seis que faltaban se reconocen', () => {
  assert.deepStrictEqual(L.medicamentosAEvitar('Flurbiprofeno, sulindaco, diflunisal, tolmetina, nabumetona y Pepto Bismol'),
    ['flurbiprofeno', 'sulindaco', 'diflunisal', 'tolmetina', 'nabumetona', 'subsalicilato de bismuto']);
});

test('remedios: decir que no se toman o que se es alérgico no avisa', () => {
  for (const t of ['no tomo ibuprofeno', 'No tomé ibuprofeno', 'soy alérgico a la aspirina', 'alergia: ibuprofeno', 'sin ibuprofeno', 'no tomo antalgina']) {
    assert.deepStrictEqual(L.medicamentosAEvitar(t), [], t);
    assert.strictEqual(L.mencionaMetamizol(t), false, t);
  }
});

test('remedios: ante la duda se avisa', () => {
  for (const t of ['ibuprofeno', 'ya no tomo ibuprofeno', 'no tomo ibuprofeno desde ayer', 'no puedo dormir sin tomar ibuprofeno', 'tomo ibuprofeno para la alergia', 'para la alergia: ibuprofeno', 'no tengo fiebre, tomo ibuprofeno', 'no tomo aspirina pero sí ibuprofeno']) {
    assert.ok(L.medicamentosAEvitar(t).includes('ibuprofeno'), t);
  }
});

test('dictado: no poder retener líquidos se pregunta como vómitos', () => {
  for (const t of ['no puedo retener líquidos', 'no retiene nada', 'no puede tomar nada', 'no logra pasar agua']) assert.ok(L.interpretarDictado(t).alarmas.includes('vomitos'), t);
  for (const t of ['puedo retener líquidos', 'no puedo tomar nada de aspirina', 'no aguanto el dolor de cabeza, quiero agua']) assert.ok(!L.interpretarDictado(t).alarmas.includes('vomitos'), t);
});

test('próximo control: no lo borra un «no me atendieron» y, si pasó, se recuerda', () => {
  const cita = { id: 'a1', ts: h(48), atendido: 'si', proximo: '2027-01-06' };
  const no = { id: 'a2', ts: h(1), atendido: 'no' };
  assert.strictEqual(L.proximoControl(con({ atenciones: [cita, no] }), ahora), '2027-01-06');
  const pasada = con({ atenciones: [{ ...cita, proximo: '2027-01-04' }, no] });
  assert.strictEqual(L.proximoControl(pasada, ahora), '');
  assert.strictEqual(L.citaVencida(pasada, ahora), '2027-01-04');
  assert.strictEqual(L.citaVencida(con({ atenciones: [{ ...cita, proximo: '2027-01-04' }, { id: 'a3', ts: h(1), atendido: 'si' }] }), ahora), '');
});

test('avisos por datos: presión, llenado, orina rojiza y transaminasas', () => {
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'r', ts: h(1), pas: 80, pad: 50, llenado: 3 }] })), ['presion_baja', 'llenado']);
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'r', ts: h(1), pas: 110, pad: 95 }] })), ['presion_junta']);
  assert.deepStrictEqual(ids(con({ orina: [{ id: 'o1', ts: h(5), ml: 100, horas: 4, color: 'Rojizo' }, { id: 'o2', ts: h(1), ml: 300, horas: 4, color: 'Amarillo claro' }] })), ['orina_rojiza']);
  assert.deepStrictEqual(ids(con({ lab: [{ id: 'l', ts: h(1), tgp: 1200 }] })), ['transaminasas']);
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'r', ts: h(1), pas: 80, pad: 50 }] }, { edad: 8 })), []);
});

test('avisos por datos: una medida nueva normal o de más de un día ya no avisa', () => {
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'r1', ts: h(5), pas: 80, pad: 50 }, { id: 'r2', ts: h(1), pas: 115, pad: 75 }] })), []);
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'r', ts: h(30), pas: 80, pad: 50 }] })), []);
});

test('hoja PDF: no dice «Ninguno» si después del control se anotó un dato grave', () => {
  const caja = p => V.modeloHoja(p, ahora).resumen.find(c => c.titulo === 'Signos de alarma');
  assert.strictEqual(caja(con({ controles: [todoNo(h(3))] })).valor, 'Ninguno');
  const despues = con({ controles: [todoNo(h(3))], registros: [{ id: 'r', ts: h(1), pas: 80, pad: 50 }] });
  assert.strictEqual(caja(despues).valor, 'Por revisar');
  assert.match(caja(despues).detalle, /Después anotó: Presión baja: 80\/50/);
  assert.match(L.resumenTexto(despues, ahora), /Después anotó, .*Presión baja: 80\/50/);
  const orina = con({ controles: [todoNo(h(3))], orina: [{ id: 'o', ts: h(1), ml: 0, horas: 6 }] });
  assert.strictEqual(caja(orina).valor, 'Por revisar');
  const antes = con({ controles: [todoNo(h(1))], registros: [{ id: 'r', ts: h(3), pas: 80, pad: 50 }] });
  assert.strictEqual(caja(antes).valor, 'Ninguno');
});

test('panel: una bebida o un «no me atendieron» no ponen los datos al día', () => {
  const viejos = { registros: [{ id: 'r', ts: h(40), temp: 37, fiebre: 'no' }] };
  for (const extra of [{ liquidos: [{ id: 'q', ts: h(1), ml: 200 }] }, { atenciones: [{ id: 'a', ts: h(1), atendido: 'no' }] }]) {
    const s = G.clasificar(con({ ...viejos, ...extra }), ahora);
    assert.deepStrictEqual([s.etiqueta, s.atrasado, s.ultimo], ['Sin datos al día', true, h(1)]);
  }
});

test('inglés: los textos nuevos se traducen', () => {
  for (const t of ['TGO o TGP muy alta: 1200', 'Con 1000 o más, ve al hospital ahora.', 'Anotar qué pasó', 'Tu control era el 04/01/2027. Si no fuiste, ve.', 'Falta que un médico apruebe esto. Fuente: guía de bolsillo del CDC.']) assert.notStrictEqual(I.traducir(t), t, t);
});
