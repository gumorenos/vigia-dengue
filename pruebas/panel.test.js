'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const leer = f => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

/* Dos acciones con el mismo nombre: la segunda pisa a la primera sin dar error. */
test('ningún botón de la app ni del panel comparte nombre de acción con otro', () => {
  for (const archivo of ['app.js', 'medico.js']) {
    const bloque = /\n  const ACCIONES = \{\n([\s\S]*?)\n  \};\n/.exec(leer(archivo))[1];
    const nombres = [...bloque.matchAll(/^    (?:async )?([A-Za-z_]\w*)\s*\(/gm)].map(x => x[1]);
    assert.ok(nombres.length > 5, archivo);
    assert.deepStrictEqual(nombres.filter((n, i) => nombres.indexOf(n) !== i), [], archivo);
  }
  assert.match(leer('app.js'), /boton\('hablar', 'Hablar'\)/);
  assert.match(leer('app.js'), /\n    hablar\(\) \{ escuchar\(\); \},\n/);
});

test('dar por resueltos los avisos no incluye los que llegaron sin mostrarse', async () => {
  const G = require('../public/gravedad.js');
  const ahora = Date.now();
  const datos = alarmas => ({ ficha: { edad: 30 }, registros: [], orina: [], liquidos: [], lab: [], controles: [], atenciones: [], alarmas });
  const primera = { id: 'al1', ts: ahora - 60000, signo: 'sangrado' };
  let lista = [{ id: 'p1', nombre: 'Persona Inventada', datos: datos([primera]), resueltas: [] }];
  const enviado = [], oyentes = {}, relojes = [];
  let pintado = '';
  const app = { set innerHTML(h) { pintado = h; }, get innerHTML() { return pintado; }, addEventListener: (t, f) => { oyentes[t] = f; }, querySelector: () => null };
  const location = { hash: '', origin: 'https://ejemplo.invalid', pathname: '/medico' };
  const Notification = class { static permission = 'granted'; };
  const window = {
    Logica: require('../public/logica.js'), Gravedad: G, Notification, addEventListener: () => {}, scrollTo: () => {},
    Vistas: { esc: t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), cuando: () => 'hoy', graficos: () => '', tablaCartilla: () => '', anotaciones: () => '' },
    Compartir: {
      cerrado: () => false, deprueba: () => false, hayServidor: () => new Promise(() => {}),
      pedir: async (metodo, ruta, cuerpo) => {
        if (metodo === 'GET') return { consultorio: 'tu médico', pacientes: JSON.parse(JSON.stringify(lista)) };
        enviado.push({ ruta, cuerpo }); return {};
      }
    }
  };
  const document = { title: 'Panel', hidden: false, addEventListener: () => {}, getElementById: id => id === 'app' ? app : id === 'nota' && pintado.includes('id="nota"') ? { value: 'Lo evalué' } : null };
  const sessionStorage = { getItem: () => 'clave-inventada-de-prueba', setItem: () => {}, removeItem: () => {} };
  location.hash = '#p=p1';
  vm.runInNewContext(leer('medico.js'), { window, document, location, sessionStorage, Notification, setInterval: f => relojes.push(f), clearInterval: () => {} });
  const vuelta = () => new Promise(r => setImmediate(r));
  await vuelta();

  const guardado = /data-claves="([^"]*)"/.exec(pintado)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  assert.ok(JSON.parse(guardado).length, 'la primera señal está en pantalla');
  /* Llega otra señal mientras el médico escribe: se recarga, pero no se repinta. */
  lista[0].datos = datos([primera, { id: 'al2', ts: ahora, signo: 'respirar' }]);
  const antes = pintado;
  await relojes[0]();
  assert.strictEqual(pintado, antes, 'no pisa lo que se está escribiendo');

  const formulario = { id: 'f-resolver', dataset: { paciente: 'p1', claves: guardado }, elements: { nota: { value: 'Lo evalué' } }, querySelector: () => ({ textContent: '', isConnected: true }) };
  await oyentes.submit({ preventDefault: () => {}, target: formulario });
  assert.strictEqual(enviado.filter(x => x.ruta === 'api/medico/pacientes/p1/visto').length, 1, 'abrir la ficha queda anotado una vez');
  const resueltas = enviado.filter(x => !x.ruta.endsWith('/visto'));
  assert.strictEqual(resueltas.length, 1);
  assert.strictEqual(resueltas[0].ruta, 'api/medico/pacientes/p1/resolver');
  assert.ok(resueltas[0].cuerpo.claves.some(k => k.includes('al1')));
  assert.ok(!resueltas[0].cuerpo.claves.some(k => k.includes('al2')), 'la señal nueva sigue pendiente');
});
