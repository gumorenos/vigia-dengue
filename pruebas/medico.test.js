const test = require('node:test');
const assert = require('node:assert');
const D = require('../public/datos.js');
const L = require('../public/logica.js');

test('el suero oral se conserva al guardar y se separa en el resumen', () => {
  const ahora = new Date(2026, 11, 30, 12).getTime();
  const liquidos = t => L.interpretarDictado(t).items.filter(i => i.lista === 'liquidos').map(i => i.datos);
  assert.deepStrictEqual(liquidos('tomé 200 ml de suero y 300 ml de agua'), [{ ml: 200, sro: true }, { ml: 300 }]);
  assert.deepStrictEqual(liquidos('tomé 2 vasos de suero oral'), [{ ml: 400, sro: true }]);

  const p = D.paciente('Persona Inventada');
  p.liquidos = [{ id: 'a', ts: ahora, ml: 200, sro: true }, { id: 'b', ts: ahora, ml: 300 }];
  const limpio = D.limpiarPaciente(JSON.parse(JSON.stringify(p)));
  assert.deepStrictEqual(limpio.liquidos.map(x => x.sro), [true, undefined]);
  assert.match(L.resumenTexto(limpio, ahora), /500 mL \(200 mL de suero oral\)/);
  assert.match(D.csv(limpio), /Suero oral tomado/);
});
