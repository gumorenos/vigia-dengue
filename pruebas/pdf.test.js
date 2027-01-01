'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Pdf = require('../public/pdf.js');

const texto = bytes => Buffer.from(bytes).toString('latin1');
const celda = t => ({ texto: [t], negrita: false });

globalThis.window = { Logica: require('../public/logica.js') };
require('../public/vistas.js');
const L = globalThis.window.Logica;
const { modeloHoja } = globalThis.window.Vistas;

const AHORA = new Date(2026, 11, 30, 20, 0).getTime();
const ts = (dia, hora) => new Date(2026, 11, 20 + dia, hora, 0).getTime();
const vacio = ficha => ({ ficha: { inicio: '2026-12-21', ...ficha }, registros: [], orina: [], liquidos: [], lab: [], alarmas: [], controles: [] });
const paginas = s => Number(/\/Count (\d+)/.exec(s)[1]);
const veces = (s, t) => s.split(`(${t}`).length - 1;

/* Caso inventado con los 10 días llenos, textos largos y varias señales. */
function lleno() {
  const p = vacio({ nombre: 'Paciente de ejemplo con un nombre muy largo '.repeat(3), edad: 34, peso: 68, talla: 1.65,
    telefono: '000 000 000', otro: 'antecedente escrito con muchas palabras '.repeat(6), medicamentos: 'medicamentoconunnombresinespaciosdemasiadolargo'.repeat(3) });
  for (let d = 1; d <= 10; d++) {
    for (const h of [6, 12, 18]) p.registros.push({ ts: ts(d, h), fiebre: 'si', temp: 38.5, pulso: 100, llenado: 2, pas: 110, pad: 70 });
    for (const h of [7, 19]) p.orina.push({ ts: ts(d, h), ml: 1250, horas: 11.5, color: 'Amarillo oscuro' });
    p.liquidos.push({ ts: ts(d, 9), ml: 2500 });
    p.lab.push({ ts: ts(d, 10), plt: 150000 - d * 1000, hto: 40 + d, leu: 3200, tgo: 1234, tgp: 1234, ns1: 'Positivo', igm: 'Negativo', pcr: 'No hecho', lepto: 'Sin evaluar' });
  }
  for (const s of L.SIGNOS) p.alarmas.push({ ts: ts(5, 8), signo: s.id });
  return p;
}

test('el PDF tiene estructura válida y conserva tildes y paréntesis', () => {
  const s = texto(Pdf.hoja(modeloHoja(vacio({ nombre: 'Día (ñ) ≥ 3 😀' }), AHORA)));
  assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
  assert.ok(s.includes('D\\355a') && s.includes('\\(\\361\\)') && s.includes('>='));
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.strictEqual(s.slice(xref, xref + 4), 'xref');
  [...s.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert.strictEqual(s.slice(Number(m[1])).indexOf(`${i + 1} 0 obj`), 0));
});

test('nada se sale de su columna', () => {
  for (const l of Pdf.lineas([{ texto: 'Electroencefalografistaaaaaaaaaaaa amarillo oscuro' }], 8.5, 60)) assert.ok(Pdf.ancho(l.map(p => p.texto).join(' '), 8.5) <= 60);
});

test('con los 10 días llenos pasa de hoja, repite los días y nada queda fuera del papel', () => {
  const m = modeloHoja(lleno(), AHORA);
  assert.strictEqual(m.dias.length, 10);
  assert.strictEqual(m.alarmas.length, L.SIGNOS.length);
  assert.deepStrictEqual(m.fases, ['Febril', 'Febril', 'Febril', 'Febril', 'Crítica', 'Crítica', '', 'Recuperación', 'Recuperación', 'Recuperación']);
  assert.strictEqual(m.resumen[5].valor, `Sí, ${L.SIGNOS.length}`);
  const s = texto(Pdf.hoja(m));
  assert.ok(paginas(s) > 1);
  assert.ok(veces(s, 'Registro') > 1, 'repite el encabezado');
  for (const [, x, y] of s.matchAll(/ (-?[\d.]+) (-?[\d.]+) Td /g)) assert.ok(x >= 27 && x <= 815 && y >= 10 && y <= 570, `texto en ${x},${y}`);
});

test('un solo día usa 5 columnas y no dice "Ninguno" si no respondió las preguntas', () => {
  const p = vacio({ peso: 68 });
  p.registros.push({ ts: ts(4, 9), temp: 37.8 });
  let m = modeloHoja(p, AHORA);
  assert.deepStrictEqual(m.dias.map(d => d.split(' ')[0]), ['D4', 'D5', 'D6', 'D7', 'D8']);
  assert.strictEqual(m.resumen[5].valor, 'Sin anotar');
  p.controles.push({ ts: ts(10, 10), respuestas: Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no'])) });
  m = modeloHoja(p, AHORA);
  assert.strictEqual(m.resumen[5].valor, 'Ninguno');
  assert.strictEqual(paginas(texto(Pdf.hoja(m))), 1);
});

test('sin fecha de inicio, lo anotado sale en una lista', () => {
  const p = vacio({ inicio: '' });
  p.registros.push({ ts: ts(4, 9), temp: 38.4 });
  const m = modeloHoja(p, AHORA);
  assert.deepStrictEqual([m.dias.length, m.fuera.length, m.resumen[0].valor], [0, 1, 'Sin fecha']);
  assert.ok(texto(Pdf.hoja(m)).includes('38.4'));
});

test('la hoja sale sin nombre ni teléfono si no se marcan', () => {
  const p = vacio({ nombre: 'Paciente Ficticia', telefono: '900000000' });
  assert.strictEqual(modeloHoja(p, AHORA).nombre, 'Paciente Ficticia');
  const m = modeloHoja(p, AHORA, { sinNombre: true });
  assert.ok(!JSON.stringify(m).includes('Ficticia') && !JSON.stringify(m).includes('900000000'));
});

test('el cuadro de signos no dice «Ninguno» con un control viejo o con una temperatura por revisar', () => {
  const noA = ts => ({ ts, respuestas: Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no'])) });
  const caja = p => modeloHoja(p, AHORA).resumen.find(c => c.titulo === 'Signos de alarma');
  const reciente = vacio({}); reciente.controles.push(noA(AHORA - 2 * 36e5));
  assert.equal(caja(reciente).valor, 'Ninguno');
  const viejo = vacio({}); viejo.controles.push(noA(AHORA - 30 * 36e5)); // ayer
  assert.equal(caja(viejo).valor, 'Por revisar');
  assert.match(caja(viejo).detalle, /Falta revisarlas hoy/);
  const contradice = vacio({}); contradice.controles.push(noA(AHORA - 2 * 36e5));
  contradice.registros.push({ ts: AHORA - 36e5, temp: 39, fiebre: 'no' });
  assert.equal(caja(contradice).valor, 'Por revisar');
  assert.match(caja(contradice).detalle, /Revisa la temperatura/);
});
