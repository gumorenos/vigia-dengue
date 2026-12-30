'use strict';
/* Casos de la revisión que no dependen de un médico. */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
const I = require('../public/idioma.js');

const ahora = new Date(2026, 11, 29, 12).getTime();
const TOKEN = 'token-inventado-de-prueba-0123456789';

test('una fecha de inicio que no existe o futura no da días negativos', () => {
  assert.strictEqual(L.diaEnfermedad('2027-02-31', ahora), null);
  assert.strictEqual(D.limpiarPaciente({ ficha: { inicio: '2026-02-31' } }).ficha.inicio, '');
  const p = D.paciente({ ficha: { inicio: '2027-01-05' }, registros: [{ ts: ahora, temp: 38 }] });
  const texto = L.resumenTexto(p, ahora);
  assert.doesNotMatch(texto, /D-\d|D0 |día -/);
});

test('el torniquete no toma un dato que falta como cero petequias', () => {
  for (const nada of [null, undefined, '', '  ', false, []]) assert.strictEqual(L.torniquete(110, 70, nada), null);
  assert.strictEqual(L.torniquete(110, 70, 0).positiva, false);
  assert.strictEqual(L.torniquete('110', '70', '12').positiva, true);
});

test('los datos dañados se descartan al leer', () => {
  const p = D.limpiarPaciente({ registros: [{ ts: 9e15, temp: 38 }, { ts: -1, temp: 38 }, { ts: ahora, temp: 38 }], controles: [{ ts: ahora, respuestas: {} }, { ts: ahora }] });
  assert.strictEqual(p.registros.length, 1);
  assert.strictEqual(p.controles.length, 0);
});

test('lo recuperado de una copia queda por enviar al consultorio', () => {
  const mio = D.paciente({ vinculo: { token: TOKEN, consultorio: 'Prueba', pendiente: false } });
  const libro = D.limpiarLibro({ pacientes: [mio] });
  const otro = D.limpiarLibro({ pacientes: [{ ...mio, alarmas: [{ ts: ahora, signo: 'sangrado' }] }] });
  const r = D.unir(libro, otro);
  assert.strictEqual(r.porEnviar, true);
  assert.strictEqual(r.libro.pacientes[0].vinculo.pendiente, true);
  assert.strictEqual(D.unir(libro, libro).porEnviar, false);
});

test('los textos nuevos de compartir se traducen', () => {
  assert.strictEqual(I.traducir('Este código es para Rosa (inventada). Si no vas a compartir los datos de esa persona, toca «No compartir».'), "This code is for Rosa (inventada). If you are not going to share that person's data, tap “Do not share”.");
  assert.match(I.traducir('Copia restaurada: 0 paciente(s) y 2 anotación(es) que faltaban. Lo recuperado también se envía al consultorio.'), /also sent to the clinic/);
  assert.strictEqual(I.traducir('Versión del 30/12/2026'), 'Version of December 30, 2026');
});
