'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Pdf = require('../public/pdf.js');

const texto = bytes => Buffer.from(bytes).toString('latin1');
const celda = t => ({ texto: [t], negrita: false });

test('el PDF tiene estructura válida y conserva tildes y paréntesis', () => {
  const s = texto(Pdf.crear([{ tipo: 'texto', trozos: [{ texto: 'Día (ñ) «sí» ≥ 3 😀', negrita: false }] }]));
  assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
  assert.ok(s.includes('D\\355a') && s.includes('\\(\\361\\)') && s.includes('>='));
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.strictEqual(s.slice(xref, xref + 4), 'xref');
  [...s.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert.strictEqual(s.slice(Number(m[1])).indexOf(`${i + 1} 0 obj`), 0));
});

test('nada se sale de su columna y las tablas largas pasan de hoja', () => {
  for (const l of Pdf.lineas([{ texto: 'Electroencefalografistaaaaaaaaaaaa amarillo oscuro' }], 8.5, 60)) assert.ok(Pdf.ancho(l.map(p => p.texto).join(' '), 8.5) <= 60);
  const filas = Array.from({ length: 80 }, (_, i) => [celda('Fila ' + i), celda('x')]);
  const s = texto(Pdf.crear([{ tipo: 'tabla', filas }]));
  assert.ok(Number(/\/Count (\d+)/.exec(s)[1]) > 1);
  assert.ok((s.match(/\(Fila\) Tj/g) || []).length > 80, 'repite el encabezado');
});
