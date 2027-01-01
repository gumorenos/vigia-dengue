'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../public/logica.js');
const P = require('../public/provisional.js');

const ahora = new Date(2026, 11, 30, 12, 0).getTime();
const h = n => ahora - n * 3600000;
const con = (cambios, edad = 30) => ({ ...L.vacio(), ...cambios, ficha: { ...L.vacio().ficha, edad } });
/* Los de presión, llenado y orina rojiza ya están en la app publicada. */
const ids = (e) => [...L.avisosGraves(e, ahora), ...P.avisos(e, ahora)].map(a => a.id);
const pa = (pas, pad, hace = 1) => ({ id: 'p' + hace, ts: h(hace), pas, pad });

test('en Node no hay dirección: lo del panel queda apagado y lo del paciente no', () => {
  assert.strictEqual(P.PRUEBA, false);
  assert.ok(L.EXTRA_DESTACADOS.includes(P.destacados));
});
test('sin datos no hay avisos', () => assert.deepStrictEqual(ids(con({})), []));
test('presión máxima menor de 90 en adulto o sin edad', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] })), ['presion_baja']);
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] }, null)), ['presion_baja']);
  assert.deepStrictEqual(ids(con({ registros: [pa(90, 60)] })), []);
  assert.deepStrictEqual(ids(con({ registros: [pa(89, 50)] }, 8)), [], 'en niños no hay cifra todavía');
});
test('cifras juntas (20 o menos) a cualquier edad', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(100, 80)] }, 8)), ['presion_junta']);
  assert.deepStrictEqual(ids(con({ registros: [pa(101, 80)] })), []);
});
test('cuenta la última medida de las 24 horas', () => {
  assert.deepStrictEqual(ids(con({ registros: [pa(85, 50, 5), pa(110, 70, 1)] })), []);
  assert.deepStrictEqual(ids(con({ registros: [pa(85, 50, 25)] })), []);
});
test('llenado capilar de más de 2 segundos', () => {
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'a', ts: h(1), llenado: 3 }] })), ['llenado']);
  assert.deepStrictEqual(ids(con({ registros: [{ id: 'a', ts: h(1), llenado: 2 }] })), []);
});
test('orina rojiza de las últimas 24 horas', () => {
  const orina = [{ id: 'a', ts: h(10), color: 'Rojizo', ml: 100 }, { id: 'b', ts: h(1), color: 'Amarillo claro', ml: 200 }];
  assert.deepStrictEqual(ids(con({ orina })), ['orina_rojiza']);
  assert.deepStrictEqual(ids(con({ orina: [{ id: 'a', ts: h(30), color: 'Rojizo', ml: 100 }] })), []);
  assert.deepStrictEqual(ids(con({ orina: [{ id: 'a', ts: h(1), color: 'Marrón', ml: 100 }] })), []);
});
test('el hematocrito no avisa al paciente: solo va en el resumen para el médico', () => {
  const an = (hace, hto) => ({ id: 'h' + hace, ts: h(hace), hto });
  for (const lab of [[an(5, 40), an(2, 44)], [an(8, 40), an(2, 44)], [an(40, 38), an(30, 44)]]) {
    const e = con({ lab });
    assert.deepStrictEqual(ids(e), []);
    assert.deepStrictEqual(P.anteriores(e, ahora), []);
  }
  const lineas = lab => P.destacados(con({ lab }), ahora).map(x => x.texto).filter(t => /Hematocrito/.test(t));
  assert.match(lineas([an(8, 40), an(2, 44)])[0], /Hematocrito que sigue subiendo: de 40% a 44%/);
  assert.strictEqual(lineas([an(40, 38), an(30, 44)]).length, 1, 'sigue en el resumen aunque pase un día');
  assert.deepStrictEqual(lineas([an(5, 40), an(2, 44)]), [], 'una subida aislada no');
  assert.deepStrictEqual(lineas([an(2, 44)]), []);
});

test('lo grave sigue hasta que un médico atendió y las ocho preguntas salen en No', () => {
  const registros = [pa(85, 50, 30), pa(110, 70, 1)];
  const ver = extra => P.anteriores(con({ registros, ...extra }), ahora).map(x => x.id);
  const si = hace => [{ id: 'a', ts: h(hace), atendido: 'si' }];
  const resp = (hace, cambios) => ({ id: 'c' + hace, ts: h(hace), respuestas: { ...Object.fromEntries(L.SIGNOS.map(s => [s.id, 'no'])), ...cambios } });
  const uno = L.SIGNOS[3].id;
  assert.deepStrictEqual(ids(con({ registros })), [], 'la última medida está bien');
  assert.deepStrictEqual(ver(), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: [{ id: 'a', ts: h(2), atendido: 'no' }], controles: [resp(1)] }), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: si(40), controles: [resp(1)] }), ['presion_baja'], 'la atención fue antes');
  assert.deepStrictEqual(ver({ atenciones: si(2) }), ['presion_baja'], 'faltan las preguntas');
  assert.deepStrictEqual(ver({ atenciones: si(2), controles: [resp(3)] }), ['presion_baja'], 'respondidas antes de la atención');
  assert.deepStrictEqual(ver({ atenciones: si(2), controles: [resp(1, { [uno]: 'si' })] }), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: si(2), controles: [resp(1, { [uno]: 'nose' })] }), ['presion_baja']);
  assert.deepStrictEqual(ver({ atenciones: si(2), controles: [{ id: 'c', ts: h(1), respuestas: { [uno]: 'no' } }] }), ['presion_baja'], 'incompletas');
  assert.deepStrictEqual(ver({ atenciones: si(2), controles: [resp(1)] }), []);
});
test('el resumen no dice que no hubo atención cuando sí se anotó', () => {
  const linea = extra => P.destacados(con({ registros: [pa(85, 50, 30), pa(110, 70, 1)], ...extra }), ahora).map(x => x.texto).find(t => t.startsWith('Antes'));
  assert.match(linea(), /^Antes, sin atención anotada: Presión baja/);
  assert.match(linea({ atenciones: [{ id: 'a', ts: h(2), atendido: 'no' }] }), /^Antes, sin atención anotada/);
  assert.match(linea({ atenciones: [{ id: 'a', ts: h(40), atendido: 'si' }] }), /^Antes, sin atención anotada/);
  assert.match(linea({ atenciones: [{ id: 'a', ts: h(2), atendido: 'si' }] }), /^Antes, con atención anotada y sin descartar señales de alarma/);
});
test('lo que ya se avisa no se repite como anterior', () => {
  assert.deepStrictEqual(P.anteriores(con({ registros: [pa(85, 50, 1)] }), ahora), []);
});

test('fases según la fiebre', () => {
  const m = (hace, fiebre, temp) => ({ id: 'm' + hace, ts: h(hace), fiebre, temp });
  const ver = (registros, remedios) => P.fase(con({ registros, remedios }), ahora);
  assert.strictEqual(ver([m(2, 'no', 36.8)]), null, 'sin fiebre anotada no hay fase');
  assert.deepStrictEqual(ver([m(2, 'si', 39)]), { tipo: 'febril' });
  assert.deepStrictEqual(ver([m(30, 'si', 39)]), { tipo: 'sin_datos' });
  assert.deepStrictEqual(ver([m(10, 'si', 39), m(2, 'no', 37)]), { tipo: 'una_lectura' });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)]), { tipo: 'critica', conRemedio: false, horas: 40 });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)], [{ id: 'r', ts: h(22), nombre: 'Paracetamol' }]), { tipo: 'critica', conRemedio: true, horas: 22 });
  assert.deepStrictEqual(ver([m(40, 'si', 39), m(30, 'no', 38), m(2, 'no', 37)]), { tipo: 'una_lectura' }, '38,0 cuenta como fiebre');
});

test('no poder tomar líquidos manda ir ya', () => {
  assert.deepStrictEqual(ids(con({ liquidos: [{ id: 'a', ts: h(1), ml: 0, noTolera: true }] })), ['no_tolera']);
});

test('paracetamol de las últimas 24 horas, sin dosis máxima', () => {
  const remedios = [{ id: 'a', ts: h(30), nombre: 'Paracetamol', mg: 500 }, { id: 'b', ts: h(10), nombre: 'Paracetamol', mg: 500 }, { id: 'c', ts: h(2), nombre: 'Panadol' }];
  const r = P.remediosDelDia(con({ remedios }), ahora);
  assert.deepStrictEqual([r.tomas, r.mg, r.sinCantidad, r.doble], [2, 500, 1, false]);
  assert.strictEqual(P.remediosDelDia(con({ remedios: [...remedios, { id: 'd', ts: h(1), nombre: 'Antigripal X' }] }), ahora).doble, true);
});

test('los remedios y el «no pude tomar» se guardan y se borran bien', () => {
  const D = require('../public/datos.js');
  const e = D.limpiarPaciente(con({ remedios: [{ id: 'a1', ts: h(1), nombre: 'Paracetamol', mg: 500, otro: 'x' }], liquidos: [{ id: 'b1', ts: h(1), ml: 0, noTolera: true }] }));
  assert.deepStrictEqual(e.remedios, [{ id: 'a1', ts: h(1), nombre: 'Paracetamol', mg: 500 }]);
  assert.strictEqual(e.liquidos[0].noTolera, true);
  L.quitarAnotacion(e, 'remedios', 'a1', ahora);
  assert.deepStrictEqual(D.limpiarPaciente(e).remedios, []);
});

test('cada aviso dice de qué fuente sale', () => {
  const e = con({ registros: [{ ...pa(85, 70), llenado: 4 }] });
  for (const a of P.avisos(e, ahora)) assert.ok(a.fuente && a.titulo && a.texto);
});

test('una vitamina o el suero no cuentan como remedio que baja la fiebre', () => {
  const m = (hace, fiebre, temp) => ({ id: 'm' + hace, ts: h(hace), fiebre, temp });
  const registros = [m(40, 'si', 39), m(20, 'no', 37), m(2, 'no', 36.8)];
  const ver = nombre => P.fase(con({ registros, remedios: [{ id: 'r', ts: h(22), nombre }] }), ahora).conRemedio;
  assert.deepStrictEqual(['Vitamina C', 'Suero oral'].map(ver), [false, false]);
  assert.deepStrictEqual(['Paracetamol', 'Kitadol', 'Vitamina C con paracetamol'].map(ver), [true, true, true]);
});

test('la hoja y el texto para el médico llevan remedios y «no tolera»', () => {
  globalThis.window = { Logica: L };
  require('../public/vistas.js');
  const p = { ...con({ remedios: [{ id: 'r', ts: h(2), nombre: 'Paracetamol', mg: 500 }], liquidos: [{ id: 'q', ts: h(1), ml: 0, noTolera: true }] }), id: 'p1' };
  p.ficha.inicio = '2026-12-28';
  const hoja = JSON.stringify(globalThis.window.Vistas.modeloHoja(p, ahora));
  assert.match(hoja, /Remedios tomados/);
  assert.match(hoja, /Paracetamol 500 mg/);
  assert.match(hoja, /No toleró/);
  assert.match(L.resumenTexto(p, ahora), /Remedios tomados[\s\S]*Paracetamol · 500 mg/);
  assert.match(L.resumenTexto(p, ahora), /No pudo tomar líquidos o los vomitó/);
});

const toma = mg => [{ id: 'a', ts: h(2), nombre: 'Paracetamol', mg }];
const tope = (ficha, remedios) => P.topeParacetamol({ ...L.vacio(), remedios, ficha: { ...L.vacio().ficha, ...ficha } }, ahora);
const NO_SE = { sinCalculo: true };

test('tope de paracetamol: adultos de más de 50 kg a 3 g y niños a 60 mg por kilo', () => {
  const t = (mg, ficha) => tope(ficha, toma(mg));
  assert.strictEqual(t(2999, { edad: 40, peso: 70 }), null);
  assert.strictEqual(t(3000, { edad: 40, peso: 70 }).porKilo, false);
  assert.strictEqual(t(1200, { edad: 6, peso: 20 }).tope, 1200);
  assert.strictEqual(t(1199, { edad: 6, peso: 20 }), null);
  assert.strictEqual(t(480, { edad: 0, edadMeses: 6, peso: 8 }).tope, 480);
  assert.strictEqual(tope({ edad: 40, peso: 70 }, []), null, 'sin paracetamol anotado no dice nada');
});

test('paracetamol: donde el tope no aplica o no se puede calcular, no da cifra', () => {
  for (const ficha of [{ edad: 40, peso: 50 }, { edad: 40, peso: 48 }, { edad: 40 }, { peso: 70 },
    { edad: 0, peso: 8 }, { edad: 0, edadMeses: 2, peso: 5 }, { edad: 65, peso: 70 }]) {
    assert.deepStrictEqual(tope(ficha, toma(500)), NO_SE, JSON.stringify(ficha));
    assert.deepStrictEqual(tope(ficha, toma(4000)), NO_SE, JSON.stringify(ficha));
  }
  const riesgos = [{ dm: true }, { hta: true }, { gestante: true }, { obesidad: true }, { riesgoSocial: true }, { rinon: true }, { corazon: true },
    { higado: true }, { coagulacion: true }, { defensas: true }, { anticoagulante: true }, { medicamentos: 'warfarina' }, { otro: 'cirrosis' }];
  for (const r of riesgos) {
    assert.deepStrictEqual(tope({ edad: 40, peso: 70, ...r }, toma(3000)), NO_SE, JSON.stringify(r));
    assert.deepStrictEqual(tope({ edad: 6, peso: 20, ...r }, toma(1200)), NO_SE, JSON.stringify(r));
  }
});

test('paracetamol: con un antigripal o una toma sin cantidad la suma no está completa', () => {
  const ficha = { edad: 40, peso: 70 };
  const gripe = { id: 'g', ts: h(1), nombre: 'Antigripal X' };
  assert.deepStrictEqual(tope(ficha, [...toma(500), gripe]), NO_SE);
  assert.deepStrictEqual(tope(ficha, [...toma(500), { id: 'b', ts: h(1), nombre: 'Panadol' }]), NO_SE);
  assert.strictEqual(tope(ficha, [...toma(3000), gripe]).tope, 3000, 'si ya llegó, se avisa igual');
  assert.match(P.destacados({ ...L.vacio(), remedios: [...toma(500), gripe] }, ahora).map(x => x.texto).join('\n'), /sin contar remedios para la gripe/);
});
