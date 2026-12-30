const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');

const ahora = new Date(2027, 0, 5, 15, 0).getTime();
const hoy = (h, m = 0) => new Date(2027, 0, 5, h, m).getTime();
const ayer = h => new Date(2027, 0, 4, h).getTime();
const todoNo = Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no']));
const base = () => L.vacio();

test('la cartilla tiene 8 signos de alarma', () => assert.strictEqual(L.SIGNOS.length, 8));

test('día de enfermedad: el día de inicio es el 1, también cruzando de año', () => {
  assert.strictEqual(L.diaEnfermedad('2027-01-05', ahora), 1);
  assert.strictEqual(L.diaEnfermedad('2026-12-31', ahora), 6);
  assert.strictEqual(L.diaEnfermedad('', ahora), null);
});

test('fases de la cartilla, sin inventar la del día 7', () => {
  assert.deepStrictEqual([1, 4, 5, 6, 7, 8, 10, 11].map(L.faseCartilla),
    ['Febril', 'Febril', 'Crítica', 'Crítica', null, 'Recuperación', 'Recuperación', null]);
});

test('flujo urinario como en la cartilla: mL / (kg × h)', () => {
  assert.strictEqual(L.flujoUrinario(150, 60, 2), 1.25);
  assert.strictEqual(L.flujoUrinario(150, null, 2), null);
  assert.strictEqual(L.flujoUrinario(150, 60, 0), null);
});

test('números escritos a mano', () => {
  assert.strictEqual(L.numero('37,8'), 37.8);
  assert.strictEqual(L.numero('140,000', true), 140000);
  assert.strictEqual(L.numero('140 000', true), 140000);
  assert.strictEqual(L.numero('', true), null);
  assert.ok(Number.isNaN(L.numero('abc')));
  assert.ok(Number.isNaN(L.numero('1,5', true)));
});

test('grupos de riesgo y medicamentos de la cartilla', () => {
  assert.deepStrictEqual(L.motivosRiesgo({ hta: true, edad: 70 }), ['hipertensión', '65 años o más']);
  assert.deepStrictEqual(L.motivosRiesgo({ edad: 30 }), []);
  assert.deepStrictEqual(L.medicamentosAEvitar('Ibuprofeno 400, ácido acetilsalicílico'), ['aspirina', 'ibuprofeno']);
  assert.deepStrictEqual(L.medicamentosAEvitar('paracetamol'), []);
  assert.deepStrictEqual(L.medicamentosAEvitar('Apronax, Voltaren, Advil, ketorolaco y meloxicam'), ['ibuprofeno', 'naproxeno', 'diclofenaco', 'ketorolaco', 'meloxicam']);
  assert.deepStrictEqual(L.motivosRiesgo({ obesidad: true, riesgoSocial: true, otro: 'ninguno' }), ['obesidad', 'vive solo, lejos o sin transporte']);
});

test('sin control no se afirma que no hay signos', () => {
  assert.strictEqual(L.estadoControl(base(), ahora).tipo, 'sin_revisar');
});

test('control de ayer no vale para hoy', () => {
  const e = base();
  e.controles.push({ ts: ayer(20), respuestas: todoNo });
  assert.strictEqual(L.estadoControl(e, ahora).tipo, 'sin_revisar');
});

test('control incompleto no cuenta como "todo No"', () => {
  const e = base();
  e.controles.push({ ts: hoy(10), respuestas: { abdomen: 'no' } });
  assert.strictEqual(L.estadoControl(e, ahora).tipo, 'sin_revisar');
});

test('"No estoy seguro" nunca se convierte en No', () => {
  const e = base();
  e.controles.push({ ts: hoy(10), respuestas: { ...todoNo, respirar: 'nose' } });
  const c = L.estadoControl(e, ahora);
  assert.strictEqual(c.tipo, 'dudas');
  assert.match(L.lineaControl(c), /dificultad respiratoria.*acude al hospital/);
});

test('un signo de alarma manda sobre todo lo demás, incluso uno de ayer', () => {
  const e = base();
  e.alarmas.push({ ts: ayer(9), signo: 'sangrado' });
  e.controles.push({ ts: hoy(10), respuestas: todoNo });
  const s = L.estadoHoy(e, ahora);
  assert.strictEqual(s.nivel, 'rojo');
  assert.strictEqual(s.titulo, 'Acude al hospital');
});

test('fiebre que baja', () => {
  const e = base();
  e.registros.push({ ts: ayer(9), fiebre: 'si' }, { ts: hoy(9), fiebre: 'no' });
  assert.strictEqual(L.estadoHoy(e, ahora).fiebre.tipo, 'bajo');
  e.registros.push({ ts: hoy(14), fiebre: 'si' });
  assert.strictEqual(L.estadoHoy(e, ahora).fiebre.tipo, 'con_fiebre');
});

test('ningún texto de estado dice que el paciente está estable', () => {
  const casos = [base(), L.ejemplo(ahora)];
  for (const e of casos) {
    const s = L.estadoHoy(e, ahora);
    assert.doesNotMatch(`${s.titulo} ${s.detalle} ${L.lineaControl(s.control)}`, /estable|estás bien|sin riesgo/i);
  }
});

test('el ejemplo está en el día 5 y su resumen lo dice', () => {
  const e = L.ejemplo(ahora);
  assert.strictEqual(L.diaEnfermedad(e.ficha.inicio, ahora), 5);
  const r = L.resumenTexto(e, ahora);
  assert.match(r, /DATOS DE EJEMPLO/);
  assert.match(r, /hoy es el día 5/);
  assert.match(r, /plaquetas 110000/);
});

test('el ejemplo no tiene registros en el futuro, ni de madrugada', () => {
  const temprano = new Date(2027, 0, 5, 0, 20).getTime();
  const e = L.ejemplo(temprano);
  for (const x of [...e.registros, ...e.orina, ...e.lab]) assert.ok(x.ts <= temprano);
});

test('el resumen puede salir sin nombre ni teléfono', () => {
  const e = L.ejemplo(ahora);
  e.ficha.nombre = 'Ana Prueba';
  e.ficha.telefono = '900000001';
  assert.match(L.resumenTexto(e, ahora), /Ana Prueba/);
  const sin = L.resumenTexto(e, ahora, { sinNombre: true });
  assert.doesNotMatch(sin, /Ana Prueba|900000001/);
  assert.match(sin, /hoy es el día 5/);
});
