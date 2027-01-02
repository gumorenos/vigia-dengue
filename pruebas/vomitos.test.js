const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
const G = require('../public/gravedad.js');

const MIN = 60000, H = 3600000;
const en = (a, m, d, h, min, s) => new Date(a, m - 1, d, h, min, s || 0).getTime();
const T = en(2027, 1, 2, 10, 0);
const con = (...ts) => ({ ...L.vacio(), vomitos: ts.map((t, i) => ({ id: 'v' + i, ts: t })) });
const signos = e => L.senales(e).map(a => a.signo);

test('uno o dos vómitos no encienden la señal', () => {
  assert.deepEqual(signos(con()), []);
  assert.deepEqual(signos(con(T)), []);
  assert.deepEqual(signos(con(T, T + 10 * MIN)), []);
});

test('tres en justo una hora encienden la señal; un minuto más, no', () => {
  assert.deepEqual(signos(con(T, T + 30 * MIN, T + 60 * MIN)), ['vomitos']);
  assert.deepEqual(signos(con(T, T + 30 * MIN, T + 61 * MIN)), []);
  /* Por minutos, como se ve en la pantalla: 10:00 y 11:00 es una hora. */
  assert.deepEqual(signos(con(T + 10000, T + 30 * MIN, T + 60 * MIN + 50000)), ['vomitos']);
});

test('cuatro en justo seis horas encienden la señal; un minuto más, no', () => {
  assert.deepEqual(signos(con(T, T + 2 * H, T + 4 * H, T + 6 * H)), ['vomitos']);
  assert.deepEqual(signos(con(T, T + 2 * H, T + 4 * H, T + 6 * H + MIN)), []);
  const e = con(T, T + 2 * H, T + 4 * H, T + 6 * H);
  assert.equal(L.senales(e)[0].ts, T + 6 * H);
  assert.match(L.textoSenal(L.senales(e)[0]), /4 o más en 6 h/);
});

test('la cuenta cruza la medianoche', () => {
  const noche = en(2027, 1, 1, 23, 40);
  assert.deepEqual(signos(con(noche, noche + 15 * MIN, noche + 30 * MIN)), ['vomitos']);
  assert.equal(L.fechaLocal(noche + 30 * MIN), '2027-01-02');
});

test('borrar un vómito anotado de más apaga la señal', () => {
  const e = con(T, T + 10 * MIN, T + 20 * MIN);
  assert.deepEqual(signos(e), ['vomitos']);
  L.quitarAnotacion(e, 'vomitos', 'v1');
  assert.equal(e.vomitos.length, 2);
  assert.deepEqual(signos(e), []);
  assert.equal(e.borrados.length, 1);
});

test('seguir vomitando no repite la señal; otro episodio otro día sí', () => {
  const e = con(T, T + 10 * MIN, T + 20 * MIN, T + 30 * MIN, T + 3 * H);
  assert.equal(L.senales(e).length, 1);
  const otro = con(T, T + 10 * MIN, T + 20 * MIN, T + 30 * H, T + 30 * H + 5 * MIN, T + 30 * H + 10 * MIN);
  assert.equal(L.senales(otro).length, 2);
});

test('si ya marcó la señal a mano, no sale dos veces', () => {
  const e = con(T, T + 10 * MIN, T + 20 * MIN);
  e.alarmas.push({ id: 'a1', ts: T + 5 * MIN, signo: 'vomitos' });
  assert.equal(L.senales(e).length, 1);
  assert.equal(L.senales(e)[0].porConteo, undefined);
});

test('«no puedo tomar o lo vomité» sigue aparte y no suma a la cuenta', () => {
  const e = con(T, T + 10 * MIN);
  e.liquidos.push({ id: 'l1', ts: T + 20 * MIN, ml: 0, noTolera: true });
  assert.deepEqual(signos(e), []);
  assert.equal(L.vomitosRecientes(e, T + 30 * MIN).hora, 2);
});

test('la cuenta de las últimas horas no incluye lo que todavía no llega', () => {
  const e = con(T, T - 2 * H, T - 7 * H, T + 5 * H);
  assert.deepEqual(L.vomitosRecientes(e, T), { hora: 1, seis: 2, dia: 3 });
});

test('los vómitos salen en el resumen para el médico, la hoja de datos y el panel', () => {
  const e = con(T, T + 10 * MIN, T + 20 * MIN);
  const resumen = L.resumenTexto(e, T + H);
  assert.match(resumen, /Vómitos anotados en las últimas 24 horas: 3/);
  assert.match(resumen, /Vómitos anotados\n/);
  assert.match(resumen, /Vómitos que no paran \(por la cuenta: 3 o más en 1 h\)/);
  assert.match(D.csv(e), /Vómito,Sí/);
  const c = G.clasificar(e, T + H);
  assert.equal(c.nivel, 3);
  assert.equal(c.atrasado, false);
});

test('se guardan, se copian y no vuelven si se borraron', () => {
  const p = D.paciente({ vomitos: [{ id: 'abc', ts: T, otro: 'x' }] });
  assert.deepEqual(p.vomitos, [{ id: 'abc', ts: T }]);
  assert.deepEqual(D.limpiarPaciente({}).vomitos, []);
  const libro = D.limpiarLibro({ pacientes: [p] });
  const copia = D.leerCopia(D.copia(libro, T));
  L.quitarAnotacion(libro.pacientes[0], 'vomitos', 'abc');
  const unido = D.unir(libro, copia);
  assert.equal(unido.libro.pacientes[0].vomitos.length, 0);
});
