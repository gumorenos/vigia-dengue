const test = require('node:test');
const assert = require('node:assert');
const H = require('../public/habla.js');
const I = require('../public/idioma.js');
const L = require('../public/logica.js');

/* Micrófono de mentira: la prueba decide qué le pasa. */
function montar() {
  const creados = [], textos = [], estados = [], fines = [], relojes = [];
  class Voz {
    constructor() { creados.push(this); this.abortado = false; this.parado = false; }
    start() { this.iniciado = true; }
    stop() { this.parado = true; }
    abort() { this.abortado = true; }
  }
  const d = H.crearDictado(Voz, {
    alTexto: t => textos.push(t), alEstado: e => estados.push(e), alFin: m => fines.push(m),
    reloj: (fn, ms) => { const r = { fn, ms, vivo: true }; relojes.push(r); return r; },
    quitar: r => { if (r) r.vivo = false; }
  });
  const pasaElPlazo = () => { const r = relojes.filter(x => x.vivo).pop(); r.vivo = false; r.fn(); return r.ms; };
  const dice = (r, ...partes) => r.onresult({ results: partes.map(t => [{ transcript: t }]) });
  return { d, creados, textos, estados, fines, pasaElPlazo, dice };
}

test('dictado: lo oído a medias queda aunque nunca llegue el resultado final', () => {
  const m = montar();
  m.d.empezar('es-PE');
  const r = m.creados[0];
  assert.strictEqual(r.interimResults, true);
  r.onstart();
  m.dice(r, 'temperatura');
  m.dice(r, 'temperatura', ' 38 y medio');
  r.onend();
  assert.deepStrictEqual(m.textos, ['temperatura', 'temperatura 38 y medio']);
  assert.deepStrictEqual(m.fines, ['listo']);
  assert.deepStrictEqual(m.estados, ['abriendo', 'escuchando']);
});

test('dictado: el segundo toque detiene y nunca abre otra sesión', () => {
  const m = montar();
  m.d.empezar('es-PE');
  m.dice(m.creados[0], 'dos vasos');
  m.d.empezar('es-PE');
  assert.strictEqual(m.creados.length, 1);
  assert.strictEqual(m.creados[0].parado, true);
  m.creados[0].onerror({ error: 'aborted' });
  assert.deepStrictEqual(m.fines, ['listo']);
  assert.strictEqual(m.d.activo(), false);
});

test('dictado: si tras detener el celular no contesta, se cierra igual', () => {
  const m = montar();
  m.d.empezar('es-PE');
  m.d.empezar('es-PE');
  m.pasaElPlazo();
  assert.deepStrictEqual(m.fines, ['nada']);
});

test('dictado: sin ningún sonido ni texto se avisa', () => {
  const m = montar();
  m.d.empezar('es-PE');
  assert.strictEqual(m.pasaElPlazo(), 8000);
  assert.deepStrictEqual(m.fines, ['mudo']);
  assert.strictEqual(m.creados[0].abortado, true);
});

test('dictado: con sonido se espera más y después de hablar se corta por silencio', () => {
  const m = montar();
  m.d.empezar('es-PE');
  m.creados[0].onsoundstart();
  m.dice(m.creados[0], 'oriné 300');
  assert.strictEqual(m.pasaElPlazo(), 3500);
  assert.strictEqual(m.creados[0].parado, true);
  m.creados[0].onend();
  assert.deepStrictEqual(m.fines, ['listo']);
});

test('dictado: fin sin resultado y errores del navegador', () => {
  for (const [hace, motivo] of [
    [r => r.onend(), 'nada'],
    [r => r.onerror({ error: 'aborted' }), 'aborted'],
    [r => r.onerror({ error: 'not-allowed' }), 'not-allowed'],
    [r => r.onerror({ error: 'service-not-allowed' }), 'service-not-allowed']
  ]) {
    const m = montar();
    m.d.empezar('es-PE');
    hace(m.creados[0]);
    assert.deepStrictEqual(m.fines, [motivo]);
    assert.strictEqual(m.d.activo(), false);
  }
});

test('dictado: al salir de la pantalla se corta sin avisos y lo que llegue tarde se ignora', () => {
  const m = montar();
  m.d.empezar('es-PE');
  const r = m.creados[0];
  m.d.cancelar();
  m.dice(r, 'tarde');
  r.onend();
  assert.strictEqual(r.abortado, true);
  assert.deepStrictEqual([m.textos, m.fines], [[], []]);
});

const v = (name, lang, voiceURI, localService = true) => ({ name, lang, voiceURI, localService });

test('voz: no toma la primera de la lista si es robótica', () => {
  const iphone = [
    v('Eddy (Español (México))', 'es-MX', 'com.apple.eloquence.es-MX.Eddy'),
    v('Grandma (Español (México))', 'es-MX', 'com.apple.eloquence.es-MX.Grandma'),
    v('Mónica', 'es-ES', 'com.apple.voice.compact.es-ES.Monica'),
    v('Paulina', 'es-MX', 'com.apple.voice.compact.es-MX.Paulina')
  ];
  assert.strictEqual(H.elegirVoz(iphone, 'es').name, 'Paulina');
});

test('voz: prefiere la mejor calidad y la que no sale del celular', () => {
  const lista = [
    v('Google español de Estados Unidos', 'es_US', 'g', false),
    v('Paulina', 'es-MX', 'com.apple.voice.compact.es-MX.Paulina'),
    v('Mónica (mejorada)', 'es-ES', 'com.apple.voice.enhanced.es-ES.Monica')
  ];
  assert.strictEqual(H.elegirVoz(lista, 'es').name, 'Mónica (mejorada)');
  assert.strictEqual(H.elegirVoz(lista.slice(0, 2), 'es').name, 'Paulina');
  assert.strictEqual(H.elegirVoz(lista, 'en'), null);
  assert.strictEqual(H.elegirVoz([lista[0]], 'es').name, 'Google español de Estados Unidos');
});

/* Voz de mentira: cada frase termina cuando la prueba lo dice. */
function lectura() {
  const dichas = [], estados = [];
  class Frase { constructor(t) { this.text = t; } }
  const l = H.crearLector({ speak: f => dichas.push(f), cancel: () => {} }, Frase, { alEstado: e => estados.push(e) });
  return { l, dichas, estados };
}
const voz = { lang: 'es-MX' };

test('escuchar: pausa y sigue en la frase donde quedó', () => {
  const { l, dichas, estados } = lectura();
  l.empezar(['¿Vomitas una y otra vez?', 'Vómitos que no paran. Cuenta si son 3 o más en 1 hora.'], voz);
  assert.strictEqual(dichas[0].text, '¿Vomitas una y otra vez?');
  dichas[0].onend();
  l.pausar();
  assert.strictEqual(l.estado(), 'pausa');
  dichas[1].onend(); // el aviso de la frase cortada no hace avanzar
  l.seguir();
  assert.strictEqual(dichas[2].text, 'Vómitos que no paran.');
  dichas[2].onend();
  dichas[3].onend();
  assert.strictEqual(l.estado(), 'quieto');
  assert.deepStrictEqual(estados, ['leyendo', 'pausa', 'leyendo', 'quieto']);
});

test('escuchar: parar no deja nada pendiente', () => {
  const { l, dichas } = lectura();
  l.empezar(['Una. Dos.'], voz);
  l.parar();
  dichas[0].onend();
  l.seguir();
  assert.strictEqual(dichas.length, 1);
});

test('escuchar: no parte los decimales ni lee textos vacíos', () => {
  assert.deepStrictEqual(H.frases(['Temperatura 38.5 grados. Vómitos que no paran. ', '', ' . ']), ['Temperatura 38.5 grados.', 'Vómitos que no paran.']);
});

test('los mensajes nuevos están en inglés', () => {
  const app = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const bloque = /const FIN_DICTADO = \{\n([\s\S]*?)\n  \};/.exec(app)[1];
  const textos = [...bloque.matchAll(/'([^']{12,})'/g)].map(x => x[1]).filter(t => t.includes(' '));
  assert.ok(textos.length > 5 && L.SIGNOS.length === 8);
  for (const t of [...textos, 'Escuchando… habla ahora.', 'Abriendo el micrófono…', 'Detener', 'Pausa', 'Seguir']) assert.notStrictEqual(I.traducir(t), t, t);
});

/* Lo que escribe el micrófono del teclado, con sus puntos y mayúsculas. */
test('dictado del teclado: se entiende al tocar «Revisar»', () => {
  const items = L.interpretarDictado('Temperatura 38.5. Tomé dos vasos de agua. Oriné 300 ml.').items.map(i => i.etiqueta);
  assert.deepStrictEqual(items.sort(), ['Líquido 400 mL', 'Orina 300 mL', 'Temperatura 38.5 °C']);
});
