const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const L = require('../public/logica.js');
const D = require('../public/datos.js');

const HORA = 3600000;
const ahora = new Date(2026, 11, 29, 14, 30).getTime();
const orina = (id, horasAtras, ml, horas = null) => ({ id, ts: ahora - horasAtras * HORA, ml, horas, color: '' });
const con = cambios => Object.assign(L.vacio(), cambios);
const dictar = t => L.interpretarDictado(t);
const etiquetas = t => dictar(t).items.map(i => i.etiqueta);

test('0 mL no apaga el aviso de orina', () => {
  const e = con({ orina: [orina('a', 7, 200), orina('b', 1, 0), orina('c', 0, 0)] });
  assert.equal(L.avisoOrina(e, ahora).tipo, 'atraso');
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 1, 0)] }), ahora).tipo, 'cero');
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 3, 200), orina('b', 0, 0)] }), ahora).tipo, 'cero');
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 3, 0), orina('b', 1, 200, 2)] }), ahora), null);
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 1, null, 3)] }), ahora), null);
});

test('las horas entre orinas se comparan sin redondear', () => {
  const hueco = h => L.avisoOrina(con({ orina: [orina('a', h, 200), orina('b', 0, 200)] }), ahora);
  assert.equal(hueco(5.99), null);
  assert.equal(hueco(6), null);
  assert.deepEqual(hueco(6 + 1 / 60), { tipo: 'hueco', horas: 6.1 });
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 5.99, 200)] }), ahora), null);
  assert.equal(L.avisoOrina(con({ orina: [orina('a', 6, 200)] }), ahora).tipo, 'atraso');
  assert.equal(L.avisoOrina(con({}), ahora).tipo, 'sin_anotar');
});

test('borrar una alarma o su respuesta quita las dos, y solo esas', () => {
  const base = () => con({
    alarmas: [{ id: 'a1', ts: 1, signo: 'sangrado' }, { id: 'a2', ts: 2, signo: 'abdomen' }],
    controles: [{ id: 'c1', ts: 1, respuestas: { sangrado: 'si' } }, { id: 'c2', ts: 3, respuestas: { sangrado: 'no' } }]
  });
  let e = base();
  L.quitarAnotacion(e, 'alarmas', 'a1');
  assert.deepEqual([e.alarmas.map(x => x.id), e.controles.map(x => x.id)], [['a2'], ['c2']]);
  e = base();
  L.quitarAnotacion(e, 'controles', 'c1');
  assert.deepEqual([e.alarmas.map(x => x.id), e.controles.map(x => x.id)], [['a2'], ['c2']]);
  e = base();
  L.quitarAnotacion(e, 'controles', 'c2');
  assert.equal(e.alarmas.length, 2);
  assert.equal(L.esDeAlarma(base(), 'controles', 'c2'), false);
  assert.equal(L.esDeAlarma(base(), 'alarmas', 'a2'), true);
});

test('dictado: lo negado, dudoso o de otro día no se propone', () => {
  for (const t of ['no oriné', 'no orino desde ayer', 'hace 8 horas que no orino', 'no hice pis', 'no he orinado 12 horas',
    'no tomé 2 vasos de agua', 'ayer tuve 39 de temperatura', 'mañana voy a tomar un litro de suero', 'creo que tengo fiebre',
    'no sé si es 38 de temperatura', 'temperatura 38, temperatura 39', 'vomité 300 ml', 'vomité dos vasos de agua', 'temperatura 38 o 39',
    'presión 120 sobre 80, presión 90 sobre 60', '300 ml']) {
    assert.deepEqual(etiquetas(t), [], t);
  }
  assert.ok(dictar('vomité 300 ml').omitido);
  assert.ok(dictar('temperatura 38, temperatura 39').omitido);
  assert.ok(!dictar('temperatura 38').omitido);
});

test('dictado: decimales, unidades y cantidades sin duplicar', () => {
  assert.deepEqual(etiquetas('tengo fiebre desde ayer'), ['Con fiebre']);
  /* Orinar sí se entiende, la cantidad no: se propone sin medir y se avisa. */
  assert.deepEqual(etiquetas('oriné 2 veces 300 ml'), ['Orinó, sin medir']);
  assert.ok(dictar('oriné 2 veces 300 ml').omitido);
  assert.deepEqual(etiquetas('tomé 1,2 litros'), ['Líquido 1200 mL']);
  assert.deepEqual(etiquetas('tomé 0.3 litros de agua'), ['Líquido 300 mL']);
  assert.deepEqual(etiquetas('treinta y ocho punto cinco de temperatura'), ['Temperatura 38.5 °C']);
  assert.deepEqual(etiquetas('temperatura 38 punto cinco'), ['Temperatura 38.5 °C']);
  assert.deepEqual(etiquetas('temperatura 38.55'), []);
  assert.deepEqual(etiquetas('plaquetas 140,000'), ['Plaquetas 140000']);
  assert.deepEqual(etiquetas('oriné medio litro'), ['Orina 500 mL']);
  assert.deepEqual(etiquetas('tomé una botella de 500 ml'), ['Líquido 500 mL']);
  assert.deepEqual(etiquetas('tomé dos botellas de agua de 600 ml'), ['Líquido 1200 mL']);
  assert.deepEqual(etiquetas('oriné hace 2 horas 200 ml'), []);
  assert.deepEqual(etiquetas('oriné 200 ml'), ['Orina 200 mL']);
  assert.deepEqual(etiquetas('oriné 300'), ['Orina 300 mL']);
  assert.deepEqual(etiquetas('oriné 5 ml'), ['Orina 5 mL']);
  assert.deepEqual(etiquetas('200 ml de orina'), ['Orina 200 mL']);
  assert.deepEqual(etiquetas('tomé 2 vasos, 200 ml de suero'), ['Líquido 400 mL', 'Suero oral 200 mL']);
});

test('dictado: menciona los signos que antes se perdían', () => {
  for (const [t, signo] of [['no oriné', 'orina'], ['no orino desde ayer', 'orina'], ['hace 8 horas que no orino', 'orina'],
    ['no hice pis', 'orina'], ['oriné 0 ml', 'orina'], ['tengo las manos heladas', 'frio'], ['me ahogo', 'respirar']]) {
    assert.ok(dictar(t).alarmas.includes(signo), t);
  }
});

test('WhatsApp recortado conserva lo último de cada dato y lo de hoy', () => {
  const e = L.ejemplo(ahora);
  e.registros = [{ id: 'hoy', ts: ahora - HORA, temp: 39.4 }];
  for (let i = 0; i < 300; i++) e.liquidos.push({ id: 'l' + i, ts: ahora - (i + 30) * HORA, ml: 200 });
  for (let i = 0; i < 200; i++) e.orina.push({ id: 'o' + i, ts: ahora - (i + 2) * HORA, ml: 100 + i, horas: null, color: '' });
  const r = D.enlaceWhatsApp(e, ahora);
  const texto = decodeURIComponent(r.url);
  assert.ok(r.recortado && r.url.length <= 6000);
  assert.match(texto, /39\.4/);
  assert.match(texto, /100 mL/);
  assert.doesNotMatch(texto, /299 mL/);
});

test('el código abre en iPhones antiguos: sin búsquedas hacia atrás', () => {
  const dir = path.join(__dirname, '..', 'public');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /\(\?<[=!]/, f);
  }
});
