'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
globalThis.window = { Logica: L };
require('../public/vistas.js');
const V = globalThis.window.Vistas;

const ahora = new Date(2027, 0, 5, 15, 0).getTime();
const HORA = 3600000;
const atencion = extra => ({ id: 'a1', ts: ahora - HORA, atendido: 'si', donde: 'Centro de salud', indicaciones: 'Volver a control', proximo: '2027-01-06', ...extra });
const con = extra => ({ ...L.vacio(), id: 'p1', ...extra });

test('atención: se guarda limpia y lo que no tiene respuesta se descarta', () => {
  const p = D.limpiarPaciente(con({ atenciones: [atencion(), { id: 'a2', ts: ahora, donde: 'x' }, atencion({ id: 'a3', proximo: '2027-02-31', extra: 1 })] }));
  assert.deepStrictEqual(p.atenciones.map(a => a.id), ['a1', 'a3']);
  assert.strictEqual(p.atenciones[1].proximo, undefined);
  assert.strictEqual(p.atenciones[1].extra, undefined);
});
test('atención: sale en el resumen y en la hoja de cálculo', () => {
  const p = con({ atenciones: [atencion()] });
  const t = L.resumenTexto(p, ahora);
  assert.match(t, /Atención en un servicio de salud/);
  assert.match(t, /Sí hubo atención · Lugar: Centro de salud · Indicaciones: Volver a control · Próximo control: 06\/01\/2027/);
  assert.match(D.csv(p), /Próximo control,06\/01\/2027/);
});
test('atención: no quita ni suaviza una señal de alarma', () => {
  const alarma = { id: 'x1', ts: ahora - 2 * HORA, signo: L.SIGNOS[0].id };
  const antes = L.estadoHoy(con({ alarmas: [alarma] }), ahora);
  const despues = L.estadoHoy(con({ alarmas: [alarma], atenciones: [atencion()] }), ahora);
  assert.deepStrictEqual(despues, antes);
  assert.strictEqual(despues.nivel, 'rojo');
});
test('próximo control: el de la última atención, y no si ya pasó', () => {
  assert.strictEqual(L.proximoControl(con({ atenciones: [atencion()] }), ahora), '2027-01-06');
  assert.strictEqual(L.proximoControl(con({ atenciones: [atencion({ proximo: '2027-01-05' })] }), ahora), '2027-01-05');
  assert.strictEqual(L.proximoControl(con({ atenciones: [atencion({ proximo: '2027-01-04' })] }), ahora), '');
  assert.strictEqual(L.proximoControl(con({ atenciones: [atencion(), atencion({ id: 'a2', ts: ahora, proximo: undefined })] }), ahora), '');
});
test('atención: se puede borrar y no vuelve con una copia anterior', () => {
  const p = D.limpiarPaciente(con({ atenciones: [atencion()] }));
  L.quitarAnotacion(p, 'atenciones', 'a1', ahora);
  assert.strictEqual(p.atenciones.length, 0);
  assert.strictEqual(D.limpiarPaciente(p).borrados[0].lista, 'atenciones');
});
test('atención: está en la lista de anotaciones y en la hoja', () => {
  const p = con({ ficha: { ...L.vacio().ficha, inicio: '2027-01-03' }, atenciones: [atencion()] });
  assert.match(V.anotaciones(p), /Sí hubo atención/);
  assert.match(V.tablaCartilla(p), /Atención en un servicio de salud/);
  const m = V.modeloHoja(p, ahora);
  assert.strictEqual(m.atenciones.length, 1);
  assert.strictEqual(m.fuera.length, 0);
});
