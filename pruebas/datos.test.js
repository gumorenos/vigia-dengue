const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const D = require('../public/datos.js');

const ahora = new Date(2027, 0, 5, 15, 0).getTime();
const HORA = 3600000;
const hace = h => ahora - h * HORA;
const con = extra => ({ ...L.vacio(), ...extra });

test('sin fiebre: cuenta de anotación a anotación y cumple a las 48 h', () => {
  const e = con({ registros: [{ ts: hace(50), fiebre: 'si' }, { ts: hace(49), fiebre: 'no' }, { ts: hace(30), fiebre: 'no' }, { ts: hace(12), fiebre: 'no' }] });
  assert.deepStrictEqual([L.sinFiebre(e, ahora).tipo, L.sinFiebre(e, ahora).horas], ['en_curso', 37]);
  e.registros.push({ ts: hace(1), fiebre: 'no' });
  assert.strictEqual(L.sinFiebre(e, ahora).tipo, 'cumplido');
});

test('sin fiebre: un día sin anotar reinicia la cuenta y no se da por cumplido', () => {
  const e = con({ registros: [{ ts: hace(100), fiebre: 'si' }, { ts: hace(90), fiebre: 'no' }, { ts: hace(1), fiebre: 'no' }] });
  assert.deepStrictEqual([L.sinFiebre(e, ahora).tipo, L.sinFiebre(e, ahora).horas], ['en_curso', 0]);
});

test('sin fiebre: la cuenta no avanza sola, y la fiebre nueva la anula', () => {
  const e = con({ registros: [{ ts: hace(80), fiebre: 'si' }, { ts: hace(70), fiebre: 'no' }] });
  assert.strictEqual(L.sinFiebre(e, ahora).tipo, 'desactualizado');
  e.registros.push({ ts: hace(1), fiebre: 'si' });
  assert.strictEqual(L.sinFiebre(e, ahora), null);
  assert.strictEqual(L.sinFiebre(con({ registros: [{ ts: hace(2), fiebre: 'no' }] }), ahora), null);
});

test('orina: aviso desde las 6 horas, medida o no', () => {
  assert.strictEqual(L.orinaPendiente(con({ orina: [{ ts: hace(5.9), ml: null }] }), ahora), null);
  assert.strictEqual(L.orinaPendiente(con({ orina: [{ ts: hace(7), ml: 100 }] }), ahora).horas, 7);
  assert.strictEqual(L.orinaPendiente(L.vacio(), ahora), null);
});

test('orina sin medir no da flujo cero', () => {
  assert.strictEqual(L.flujoUrinario(null, 60, 2), null);
});

test('metamizol por sus nombres', () => {
  for (const t of ['Metamizol 500', 'DIPIRONA', 'Antalgina', 'novalgina']) assert.ok(L.mencionaMetamizol(t), t);
  assert.ok(!L.mencionaMetamizol('paracetamol'));
});

test('líquidos: solo los de hoy, y sin meta no se cumple nada', () => {
  const e = con({ liquidos: [{ ts: hace(30), ml: 500 }, { ts: hace(2), ml: 200 }, { ts: hace(1), ml: 200 }] });
  assert.deepStrictEqual(L.liquidosDelDia(e, ahora), { total: 400, meta: null, cumplida: false });
  e.ficha.metaLiquidos = 400;
  assert.ok(L.liquidosDelDia(e, ahora).cumplida);
});

test('datos del prototipo pasan a ser el primer paciente', () => {
  const viejo = { ...L.ejemplo(ahora), tocado: true };
  delete viejo.liquidos; delete viejo.ficha.metaLiquidos;
  const libro = D.limpiarLibro(viejo);
  assert.strictEqual(libro.pacientes.length, 1);
  assert.strictEqual(libro.pacientes[0].registros.length, 5);
  assert.deepStrictEqual(libro.pacientes[0].liquidos, []);
  assert.strictEqual(libro.activo, libro.pacientes[0].id);
  assert.strictEqual(D.limpiarLibro({ ...L.ejemplo(ahora), tocado: false }).pacientes.length, 0);
  assert.strictEqual(D.limpiarLibro(null).pacientes.length, 0);
});

test('copia: va y vuelve igual, y deja fuera el ejemplo', () => {
  const p = D.paciente({ ficha: { ...L.vacio().ficha, nombre: 'Ana', peso: 60 }, orina: [{ id: 'o1', ts: hace(1), ml: null, horas: null, color: '' }], registros: [{ id: 'r1', ts: hace(2), fiebre: 'si', temp: 38.5 }] });
  const libro = D.limpiarLibro({ pacientes: [p, { ...L.ejemplo(ahora), id: 'ej' }] });
  const vuelta = D.leerCopia(D.copia(libro, ahora));
  assert.deepStrictEqual(vuelta.pacientes, [libro.pacientes[0]]);
});

test('copia: archivos ajenos se rechazan', () => {
  for (const t of ['hola', '{}', '{"app":"otra","pacientes":[]}', '{"app":"vigia-dengue","version":2,"pacientes":[]}', 'null']) assert.throws(() => D.leerCopia(t), /copia/i, t);
});

test('copia: lo que no tiene la forma esperada se descarta', () => {
  const malo = '<img src=x onerror=alert(1)>';
  const texto = JSON.stringify({ app: 'vigia-dengue', version: 2, pacientes: [{ id: malo, ficha: { nombre: 'Ana', edad: malo, inicio: malo }, registros: [{ id: malo, ts: 1, temp: malo, pulso: 80 }, { ts: malo }], orina: [{ ts: 2, ml: malo, color: malo }], alarmas: [{ ts: 3, signo: malo }], lab: [{ ts: 4, ns1: malo, plt: 1000 }], controles: [{ ts: 5, respuestas: { abdomen: malo } }] }] });
  const p = D.leerCopia(texto).pacientes[0];
  assert.ok(!JSON.stringify(p).includes('<img'));
  assert.strictEqual(p.registros.length, 1);
  assert.strictEqual(p.alarmas.length, 0);
});

test('restaurar suma sin borrar ni duplicar', () => {
  const base = D.limpiarLibro({ pacientes: [D.paciente({ id: 'a', ficha: { ...L.vacio().ficha, nombre: 'Ana' }, liquidos: [{ id: 'l1', ts: 1, ml: 200 }] })] });
  const otro = D.limpiarLibro({ pacientes: [D.paciente({ id: 'a', ficha: { ...L.vacio().ficha, nombre: 'Otra' }, liquidos: [{ id: 'l1', ts: 1, ml: 200 }, { id: 'l2', ts: 2, ml: 100 }] }), D.paciente({ id: 'b' })] });
  const r = D.unir(base, otro);
  assert.deepStrictEqual([r.pacientes, r.anotaciones, r.libro.pacientes.length], [1, 1, 2]);
  assert.strictEqual(r.libro.pacientes[0].ficha.nombre, 'Ana');
  assert.deepStrictEqual(r.libro.pacientes[0].liquidos.map(x => x.id), ['l1', 'l2']);
  assert.deepStrictEqual(D.unir(r.libro, otro).anotaciones, 0);
});

test('hoja de cálculo: una fila por dato y sin fórmulas', () => {
  const p = D.paciente({ ficha: { ...L.vacio().ficha, inicio: '2027-01-05' }, registros: [{ id: 'r', ts: ahora, temp: 38.2 }] });
  const filas = D.csv(p).trim().split('\r\n');
  assert.strictEqual(filas.length, 2);
  assert.strictEqual(filas[1], '2027-01-05,15:00,1,Temperatura,38.2,°C');
});

test('calendario: un aviso diario por hora, sin nombre ni datos', () => {
  const t = D.ics(['08:00', '20:00', 'xx'], 5, ahora);
  assert.strictEqual(t.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(t, /DTSTART:20270106T080000\r\n/);
  assert.match(t, /DTSTART:20270105T200000\r\n/);
  assert.match(t, /RRULE:FREQ=DAILY;COUNT=5\r\n/);
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  const url = new URL(D.enlaceGoogle('08:00', 5, ahora));
  assert.strictEqual(url.searchParams.get('dates'), '20270106T080000/20270106T081500');
});

test('WhatsApp: un resumen largo se recorta y conserva las alarmas y lo último', () => {
  const e = { ...L.vacio(), alarmas: [{ ts: hace(200), signo: 'sangrado' }] };
  e.registros = Array.from({ length: 200 }, (_, i) => ({ ts: hace(200 - i), fiebre: 'si', temp: 38, pulso: 100 + i }));
  const r = D.enlaceWhatsApp(L.resumenTexto(e, ahora));
  assert.ok(r.recortado);
  assert.ok(r.url.length <= 6000);
  const t = decodeURIComponent(r.url);
  assert.match(t, /sangrado/i);
  assert.match(t, /pulso 299/);
  assert.doesNotMatch(t, /pulso 100\b/);
});
