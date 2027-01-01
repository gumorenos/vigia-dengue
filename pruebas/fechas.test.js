/* Fechas adelantadas y cita vencida. */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');
const G = require('../public/gravedad.js');

const H = 3600000;
const ahora = new Date(2027, 0, 1, 14).getTime();
const pac = o => D.paciente({ ficha: { inicio: '2026-12-29', edad: 30, peso: 70 }, ...o });
const todoNo = ts => ({ ts, respuestas: Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no'])) });

test('una toma con fecha adelantada se conserva y no cuenta como dato al día', () => {
  const p = pac({ registros: [{ ts: ahora + 48 * H, temp: 37, fiebre: 'no' }] });
  assert.strictEqual(p.registros.length, 1);
  const s = G.clasificar(p, ahora);
  assert.strictEqual(s.atrasado, true);
  assert.strictEqual(s.etiqueta, 'Sin datos al día');
  assert.strictEqual(s.ultimo, null);
  assert.ok(s.motivos.some(m => /todavía no llega/.test(m.texto)));
  assert.strictEqual(L.estadoFiebre(p, ahora).tipo, 'falta');
});

test('unos minutos de diferencia entre relojes no cuentan como fecha adelantada', () => {
  const p = pac({ registros: [{ ts: ahora + 5 * 60000, temp: 37, fiebre: 'no' }] });
  assert.strictEqual(G.clasificar(p, ahora).atrasado, false);
  assert.strictEqual(L.hayFuturas(p, ahora), false);
});

test('un control «No a todo» adelantado no cuenta como revisado hoy', () => {
  const p = pac({ controles: [todoNo(ahora + 5 * H)] });
  assert.strictEqual(L.estadoControl(p, ahora).tipo, 'sin_revisar');
});

test('una señal de alarma con fecha adelantada sigue avisando', () => {
  const p = pac({ alarmas: [{ ts: ahora + 48 * H, signo: 'sangrado' }] });
  assert.strictEqual(L.estadoControl(p, ahora).tipo, 'alarma');
  assert.ok(G.clasificar(p, ahora).nivel >= 3);
});

test('una orina adelantada no apaga el aviso de orina', () => {
  const p = pac({ orina: [{ ts: ahora - 8 * H, ml: 300 }, { ts: ahora + 2 * H, ml: 300 }] });
  assert.strictEqual(L.avisoOrina(p, ahora).tipo, 'atraso');
});

test('la cita que pasó sin atención se ve en el panel y en el resumen', () => {
  const p = pac({ atenciones: [{ ts: ahora - 48 * H, atendido: 'si', proximo: '2026-12-31' }] });
  assert.match(L.textoCitaVencida(p, ahora), /31\/12\/2026/);
  assert.ok(G.clasificar(p, ahora).motivos.some(m => /31\/12\/2026/.test(m.texto)));
  assert.match(L.resumenTexto(p, ahora), /31\/12\/2026: la fecha ya pasó/);
  p.atenciones.push({ id: 'b', ts: ahora - H, atendido: 'si' });
  assert.strictEqual(L.textoCitaVencida(p, ahora), '');
});
