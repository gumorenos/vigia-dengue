const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { crear } = require('../servidor/servidor.js');
const { abrir } = require('../servidor/almacen.js');

const CLAVE = 'clave-de-prueba-0123456789';

async function levantar(opciones) {
  const s = crear({ claveMedico: CLAVE, ...opciones });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${s.address().port}`;
  const pedir = async (metodo, ruta, cuerpo, llave) => {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(llave ? { Authorization: 'Bearer ' + llave } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    const texto = await r.text();
    let x; try { x = JSON.parse(texto); } catch (e) { x = texto; }
    return { estado: r.status, x, cabeceras: r.headers };
  };
  /* Los pacientes los ve un médico con su cuenta; la clave del dueño solo la crea. */
  const medico = (await pedir('POST', '/api/medico/cuentas', { nombre: 'Médica de prueba' }, CLAVE)).x.clave;
  return { pedir, medico, cerrar: () => new Promise(r => { s.closeAllConnections(); s.close(r); }) };
}
const datos = { ficha: { nombre: 'Prueba', peso: 60 }, registros: [{ ts: 1000, temp: 38, fiebre: 'si', extra: '<script>' }], sobra: 'no debe quedar' };

test('el panel pide la clave', async () => {
  const s = await levantar();
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes')).estado, 401);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, 'otra-clave-cualquiera')).estado, 401);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, CLAVE)).estado, 403, 'el dueño no ve pacientes');
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).estado, 200);
  await s.cerrar();
});

test('alta con código, consentimiento, envío y retiro', async () => {
  const s = await levantar();
  const alta = (await s.pedir('POST', '/api/medico/pacientes', { nombre: 'Paciente de prueba' }, s.medico)).x;
  assert.match(alta.codigo, /^[A-Z2-9]{8}$/);
  assert.strictEqual((await s.pedir('POST', '/api/invitacion', { codigo: alta.codigo })).estado, 200);
  assert.strictEqual((await s.pedir('POST', '/api/vincular', { codigo: alta.codigo, datos })).estado, 400, 'sin aceptar no se vincula');
  const v = (await s.pedir('POST', '/api/vincular', { codigo: alta.codigo.toLowerCase(), acepta: true, datos })).x;
  assert.ok(v.token.length > 30);
  assert.strictEqual((await s.pedir('POST', '/api/vincular', { codigo: alta.codigo, acepta: true, datos })).estado, 404, 'el código sirve una vez');

  let lista = (await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes;
  assert.strictEqual(lista[0].datos.registros[0].temp, 38);
  assert.strictEqual(lista[0].datos.registros[0].extra, undefined);
  assert.strictEqual(lista[0].datos.sobra, undefined);
  assert.ok(!JSON.stringify(lista).includes(v.token), 'la llave del paciente no sale');

  assert.strictEqual((await s.pedir('PUT', '/api/mi', { datos }, v.token)).estado, 200);
  assert.strictEqual((await s.pedir('DELETE', '/api/mi', null, v.token)).estado, 200);
  lista = (await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes;
  assert.strictEqual(lista[0].datos, null, 'retirar el permiso borra los datos');
  assert.strictEqual((await s.pedir('PUT', '/api/mi', { datos }, v.token)).estado, 401);
  await s.cerrar();
});

test('cerrar seguimiento, borrar y códigos vencidos', async () => {
  let t = Date.now();
  const s = await levantar({ ahora: () => t });
  const a = (await s.pedir('POST', '/api/medico/pacientes', { nombre: 'A' }, s.medico)).x;
  t += 25 * 3600000;
  assert.strictEqual((await s.pedir('POST', '/api/invitacion', { codigo: a.codigo })).estado, 404);
  const b = (await s.pedir('POST', `/api/medico/pacientes/${a.id}/codigo`, null, s.medico)).x;
  const v = (await s.pedir('POST', '/api/vincular', { codigo: b.codigo, acepta: true, datos })).x;
  assert.strictEqual((await s.pedir('POST', `/api/medico/pacientes/${a.id}/cerrar`, null, s.medico)).estado, 200);
  assert.strictEqual((await s.pedir('PUT', '/api/mi', { datos }, v.token)).estado, 401);
  assert.ok((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes[0].cerrado);
  assert.strictEqual((await s.pedir('DELETE', `/api/medico/pacientes/${a.id}`, null, s.medico)).estado, 200);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes.length, 0);
  await s.cerrar();
});

test('frena los intentos repetidos', async () => {
  const s = await levantar();
  for (let i = 0; i < 20; i++) await s.pedir('POST', '/api/invitacion', { codigo: 'ZZZZZZZZ' });
  assert.strictEqual((await s.pedir('POST', '/api/invitacion', { codigo: 'ZZZZZZZZ' })).estado, 429);
  await s.cerrar();
});

test('entrega la app y nada fuera de ella', async () => {
  const s = await levantar();
  const inicio = await s.pedir('GET', '/');
  assert.strictEqual(inicio.estado, 200);
  assert.ok(inicio.cabeceras.get('content-security-policy').includes("default-src 'self'"));
  for (const ruta of ['/..%2fservidor%2fservidor.js', '/%2e%2e/README.md', '/_headers']) {
    assert.strictEqual((await s.pedir('GET', ruta)).estado, 404, ruta);
  }
  await s.cerrar();
});

test('el archivo de datos queda cifrado', () => {
  const ruta = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')), 'p.cifrado');
  const a = abrir(ruta, 'clave-de-cifrado-123456');
  a.datos.pacientes.push({ id: 'x', nombre: 'Nombre que no debe leerse' });
  a.guardar();
  assert.ok(!fs.readFileSync(ruta, 'utf8').includes('Nombre que no'));
  assert.strictEqual(abrir(ruta, 'clave-de-cifrado-123456').datos.pacientes[0].nombre, 'Nombre que no debe leerse');
  assert.throws(() => abrir(ruta, 'otra-clave-distinta-000'), /clave/);
  fs.rmSync(path.dirname(ruta), { recursive: true });
});

test('prueba del torniquete', async () => {
  const s = await levantar();
  const a = (await s.pedir('POST', '/api/medico/pacientes', { nombre: 'T' }, s.medico)).x;
  const ruta = `/api/medico/pacientes/${a.id}/torniquete`;
  assert.strictEqual((await s.pedir('POST', ruta, { pas: 80, pad: 90, petequias: 3 }, s.medico)).estado, 400);
  assert.strictEqual((await s.pedir('POST', ruta, { pas: 100, pad: 70, petequias: 9 }, s.medico)).x.positiva, false);
  const t = (await s.pedir('POST', ruta, { pas: 100, pad: 70, petequias: 10 }, s.medico)).x;
  assert.deepStrictEqual([t.presion, t.positiva], [85, true]);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes[0].torniquetes.length, 2);
  await s.cerrar();
});

test('un envío vacío no borra, y un paciente cerrado no recibe códigos ni pruebas', async () => {
  const s = await levantar();
  const a = (await s.pedir('POST', '/api/medico/pacientes', { nombre: 'Alta de prueba' }, s.medico)).x;
  assert.strictEqual((await s.pedir('POST', '/api/invitacion', { codigo: a.codigo })).x.nombre, 'Alta de prueba');
  assert.strictEqual((await s.pedir('POST', '/api/vincular', { codigo: a.codigo, acepta: true })).estado, 400);
  const v = (await s.pedir('POST', '/api/vincular', { codigo: a.codigo, acepta: true, datos })).x;
  assert.ok(v.token, 'el envío sin datos no gastó el código');
  for (const cuerpo of [{}, { datos: {} }, { datos: 'x' }]) assert.strictEqual((await s.pedir('PUT', '/api/mi', cuerpo, v.token)).estado, 400);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).x.pacientes[0].datos.registros.length, 1);
  await s.pedir('POST', `/api/medico/pacientes/${a.id}/cerrar`, null, s.medico);
  assert.strictEqual((await s.pedir('POST', `/api/medico/pacientes/${a.id}/codigo`, null, s.medico)).estado, 409);
  assert.strictEqual((await s.pedir('POST', `/api/medico/pacientes/${a.id}/torniquete`, { pas: 100, pad: 70, petequias: 1 }, s.medico)).estado, 409);
  await s.cerrar();
});

test('una dirección dañada no tumba el servidor y la clave debe poder enviarse', async () => {
  const s = await levantar();
  assert.strictEqual((await s.pedir('GET', '/%00.js')).estado, 400);
  assert.strictEqual((await s.pedir('GET', '/')).estado, 200);
  await s.cerrar();
  assert.throws(() => crear({ claveMedico: 'clave con espacios y eñe' }), /sin espacios/);
});

test('los intentos errados en una puerta no cierran las otras', async () => {
  const s = await levantar();
  for (let i = 0; i < 21; i++) await s.pedir('PUT', '/api/mi', { datos }, 'llave-inventada-0123456789');
  assert.strictEqual((await s.pedir('PUT', '/api/mi', { datos }, 'llave-inventada-0123456789')).estado, 429);
  assert.strictEqual((await s.pedir('GET', '/api/medico/pacientes', null, s.medico)).estado, 200);
  await s.cerrar();
});

test('el freno cuenta el bloque IPv6 entero, igual que en los avisos', async () => {
  const { conexion } = await import('../servidor/conexion.mjs');
  const W = await import('../avisos/worker.mjs');
  for (const ip of ['2001:db8:1:2::1', '2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd', '190.0.0.1']) assert.strictEqual(conexion(ip), W.conexion(ip));
  assert.strictEqual(conexion('2001:db8:1:2::1'), conexion('2001:db8:1:2:ffff::9'));
  assert.strictEqual(conexion(null), '');
});
