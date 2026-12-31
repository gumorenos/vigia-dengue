const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');

const items = t => L.interpretarDictado(t).items.map(i => i.etiqueta);

test('entiende varias cosas en una frase', () => {
  assert.deepStrictEqual(items('Temperatura 38 y medio, tomé dos vasos de agua y oriné 300 mililitros'),
    ['Temperatura 38.5 °C', 'Orina 300 mL', 'Líquido 400 mL']);
});

test('presión, pulso y análisis', () => {
  assert.deepStrictEqual(items('presión 110 sobre 70, pulso 88, plaquetas 95 mil y hematocrito 42'),
    ['Presión 110/70', 'Pulso 88', 'Plaquetas 95000', 'Hematocrito 42%']);
});

test('fiebre solo cuando la persona lo dice', () => {
  assert.deepStrictEqual(items('temperatura 39'), ['Temperatura 39 °C']);
  assert.deepStrictEqual(items('ya no tengo fiebre'), ['Sin fiebre']);
  assert.deepStrictEqual(items('tengo fiebre, treinta y nueve grados'), ['Temperatura 39 °C', 'Con fiebre']);
});

test('números con punto, coma y litros', () => {
  assert.deepStrictEqual(items('temperatura 37 punto 8'), ['Temperatura 37.8 °C']);
  assert.deepStrictEqual(items('temperatura 37,8'), ['Temperatura 37.8 °C']);
  assert.deepStrictEqual(items('tomé un litro y medio'), ['Líquido 1500 mL']);
  assert.deepStrictEqual(items('plaquetas 120 000'), ['Plaquetas 120000']);
});

test('orina sin cantidad y negada', () => {
  assert.deepStrictEqual(items('oriné'), ['Orinó, sin medir']);
  const r = L.interpretarDictado('no he orinado');
  assert.deepStrictEqual(r.items, []);
  assert.deepStrictEqual(r.alarmas, ['orina']);
});

test('avisa de signos mencionados sin anotarlos', () => {
  const r = L.interpretarDictado('me duele mucho la barriga y me sangran las encías');
  assert.deepStrictEqual(r.items, []);
  assert.deepStrictEqual(r.alarmas, ['abdomen', 'sangrado']);
});

test('no inventa datos fuera de rango', () => {
  assert.deepStrictEqual(items('temperatura 90, pulso 900, hola'), []);
});

test('orden del panel: alarma primero', () => {
  const ahora = new Date('2026-12-29T12:00:00-05:00').getTime();
  const base = L.vacio();
  base.registros = [{ ts: ahora - 3600000, temp: 37, fiebre: 'no' }];
  assert.strictEqual(L.prioridad(base, ahora).nivel, 0);
  const riesgo = { ...base, ficha: { ...base.ficha, dm: true } };
  assert.strictEqual(L.prioridad(riesgo, ahora).nivel, 1);
  const alarma = { ...riesgo, alarmas: [{ ts: ahora, signo: 'sangrado' }] };
  const p = L.prioridad(alarma, ahora);
  assert.strictEqual(p.nivel, 3);
  assert.strictEqual(p.motivos[0], 'Sangrado');
});

test('leptospirosis: solo la exposición cuenta', () => {
  assert.strictEqual(L.exposicionLepto({ agua: 'no', ojos: 'si' }), false);
  assert.strictEqual(L.exposicionLepto({ agua: 'si' }), true);
});

test('reconoce las palabras que usan las preguntas de signos', () => {
  const alarmas = t => L.interpretarDictado(t).alarmas;
  for (const t of ['me salieron moretones', 'tengo un moretón en la pierna', 'me salieron morados', 'menstruación muy abundante', 'mi regla está muy abundante']) {
    assert.deepStrictEqual(alarmas(t), ['sangrado'], t);
  }
  for (const t of ['estoy muy decaído', 'está decaída', 'está muy inquieto']) {
    assert.deepStrictEqual(alarmas(t), ['sueno'], t);
  }
  assert.deepStrictEqual(alarmas('tomé abundante agua'), []);
});

test('un «no» de la frase anterior no borra la temperatura que sigue', () => {
  assert.deepStrictEqual(items('no orina desde ayer, temperatura 39'), ['Temperatura 39 °C']);
  assert.deepStrictEqual(items('no he orinado, presión 110 sobre 70 y tiene fiebre'), ['Presión 110/70', 'Con fiebre']);
  assert.deepStrictEqual(items('no tengo temperatura 39'), []);
  assert.deepStrictEqual(items('no he orinado, 300 mililitros'), []);
});
