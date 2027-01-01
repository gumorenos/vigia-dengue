'use strict';
/* Cinco fallos hallados en la auditoría de diciembre de 2026. Datos inventados. */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const G = require('../public/gravedad.js');
const D = require('../public/datos.js');

const DIA = 86400000;
const AHORA = new Date(2026, 11, 30, 20, 0).getTime();
const reg = (hace, fiebre, temp) => ({ id: D.nuevoId(), ts: AHORA - hace, ...(fiebre ? { fiebre } : {}), ...(temp != null ? { temp } : {}) });
const paciente = (registros = []) => { const p = D.paciente(); p.tocado = true; p.registros = registros; return p; };
const copiar = x => JSON.parse(JSON.stringify(x));
const librito = p => ({ version: 2, activo: p.id, pacientes: [p], recordatorios: { horas: [] } });

test('39 °C marcado como sin fiebre no tranquiliza: pide revisar', () => {
  const p = paciente([reg(DIA, 'si', 38.6), reg(3600000, 'no', 39)]);
  const h = L.estadoHoy(p, AHORA);
  assert.strictEqual(h.fiebre.tipo, 'revisar');
  assert.strictEqual(h.nivel, 'ambar');
  assert.match(h.detalle, /39 °C.*no tienes fiebre/);
  assert.ok(G.clasificar(p, AHORA).motivos.some(m => /no coinciden/.test(m.texto)));
  assert.match(L.resumenTexto(p, AHORA), /sin fiebre \(revisar/);
  assert.match(D.csv(p), /No \(revisar\)/);
});

test('39 °C sin haber tenido fiebre antes también pide revisar', () => {
  assert.strictEqual(L.estadoFiebre(paciente([reg(1000, 'no', 39)]), AHORA).tipo, 'revisar');
});

test('una temperatura de antes sin la respuesta de fiebre pide revisar', () => {
  assert.strictEqual(L.estadoFiebre(paciente([reg(1000, null, 39.2)]), AHORA).tipo, 'revisar');
});

test('marcar No con una temperatura igual o mayor que la del último Sí pide revisar', () => {
  const d = L.estadoFiebre(paciente([reg(DIA, 'si', 37.8), reg(1000, 'no', 37.9)]), AHORA);
  assert.deepStrictEqual([d.tipo, d.antes], ['revisar', 37.8]);
});

test('«La fiebre bajó» sale solo el día en que pasó de Sí a No', () => {
  const si = reg(2 * DIA, 'si', 39), no = reg(DIA, 'no', 37), hoy = reg(1000, 'no', 36.8);
  assert.strictEqual(L.estadoFiebre(paciente([si, no]), AHORA - DIA).tipo, 'bajo');
  const p = paciente([si, no, hoy]);
  assert.strictEqual(L.estadoFiebre(p, AHORA).tipo, 'despues');
  assert.match(L.estadoHoy(p, AHORA).titulo, /Sigue vigilando/);
  assert.ok(!G.clasificar(p, AHORA).motivos.some(m => m.texto === 'La fiebre bajó hoy'));
});

test('un No contradictorio de ayer no cuenta como el día en que bajó', () => {
  const p = paciente([reg(2 * DIA, 'si', 38.6), reg(DIA, 'no', 39), reg(1000, 'no', 37)]);
  assert.strictEqual(L.estadoFiebre(p, AHORA).tipo, 'bajo');
});

function conAlarma(signo = 'sangrado') {
  const p = paciente();
  const ts = AHORA - 1000;
  const c = { id: D.nuevoId(), ts, respuestas: { [signo]: 'si' } };
  p.controles = [c];
  p.alarmas = [{ id: D.nuevoId(), ts, signo, control: c.id }];
  return p;
}

test('una copia sin la señal pero con el Sí sigue avisando', () => {
  const p = conAlarma();
  p.alarmas = [];
  const leido = D.leerCopia(D.copia(librito(p), AHORA)).pacientes[0];
  assert.strictEqual(L.estadoHoy(leido, AHORA).nivel, 'rojo');
  assert.strictEqual(G.clasificar(leido, AHORA).nivel, 3);
  assert.match(L.resumenTexto(leido, AHORA), /Sangrado.*revisar|revisar: falta la señal/);
  assert.match(D.csv(leido), /falta la señal/);
  L.quitarSenal(leido, L.senales(leido)[0], AHORA);
  assert.strictEqual(L.senales(leido).length, 0);
});

test('restaurar una copia antigua no devuelve una alarma corregida', () => {
  const p = conAlarma();
  const vieja = D.leerCopia(D.copia(librito(copiar(p)), AHORA));
  L.quitarAnotacion(p, 'alarmas', p.alarmas[0].id, AHORA);
  const r = D.unir(librito(p), vieja);
  const q = r.libro.pacientes[0];
  assert.strictEqual(L.senales(q).length, 0);
  assert.strictEqual(q.controles.length, 0);
  assert.strictEqual(r.omitidas, 2);
  assert.strictEqual(r.anotaciones, 0);
});

test('tampoco la devuelve si se corrigió una señal que la copia tenía incompleta', () => {
  const p = conAlarma();
  const vieja = D.leerCopia(D.copia(librito(copiar(p)), AHORA));
  p.controles[0].respuestas.mareo = 'si';
  p.alarmas = [];
  L.quitarSenal(p, L.senales(p).find(a => a.signo === 'sangrado'), AHORA);
  const q = D.unir(librito(p), vieja).libro.pacientes[0];
  assert.deepStrictEqual(L.senales(q).map(a => a.signo), ['mareo']);
});

test('restaurar nunca borra lo que hay en el celular', () => {
  const p = conAlarma();
  const otro = copiar(p);
  L.quitarAnotacion(otro, 'alarmas', otro.alarmas[0].id, AHORA);
  const q = D.unir(librito(p), D.leerCopia(D.copia(librito(otro), AHORA))).libro.pacientes[0];
  assert.strictEqual(q.alarmas.length, 1);
  assert.strictEqual(q.controles.length, 1);
});

test('lo quitado se guarda en la copia y sigue quitado en otro celular', () => {
  const p = conAlarma();
  const vieja = D.leerCopia(D.copia(librito(copiar(p)), AHORA));
  L.quitarAnotacion(p, 'alarmas', p.alarmas[0].id, AHORA);
  const nuevo = D.leerCopia(D.copia(librito(p), AHORA));
  assert.strictEqual(nuevo.pacientes[0].borrados.length, 2);
  assert.strictEqual(L.senales(D.unir(nuevo, vieja).libro.pacientes[0]).length, 0);
});

test('el dictado reconoce lo que dice quien cuida', () => {
  const casos = {
    orina: ['no orina desde ayer', 'no ha orinado', 'no ha hecho pis en 12 horas', 'no hace pis desde la mañana', 'ya no orina', 'mi hijo no moja el pañal', 'no quiere hacer pichi', 'no ha ido a orinar'],
    respirar: ['no puede respirar', 'le falta el aire'],
    sueno: ['no quiere despertar', 'no se despierta'],
    frio: ['sus pies están helados', 'tiene las manos frías']
  };
  for (const [signo, frases] of Object.entries(casos)) for (const f of frases) {
    assert.ok(L.interpretarDictado(f).alarmas.includes(signo), `${f} → ${signo}`);
  }
  for (const f of ['orinó 300', 'hizo pis dos veces', 'tomó agua']) assert.deepStrictEqual(L.interpretarDictado(f).alarmas, [], f);
});
