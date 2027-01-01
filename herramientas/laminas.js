'use strict';
/* Dibuja las láminas contra el mosquito (propuesta, solo prueba):
     node herramientas/laminas.js
   Escribe los SVG en public/laminas/. Para pasarlos a imagen se abren en un
   navegador y se guardan como PNG del mismo nombre (1240 × 1754, A4).
   El texto sigue lo que escribió el epidemiólogo, en palabras simples.
   Dibujos propios; la escoba, el rociador y el mosquito son de Healthicons (CC0). */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', 'public');
const TINTA = '#10262b', VERDE = '#0d5c63', AMARILLO = '#ffd23f', CLARO = '#dcebea', ROJO = '#c8201c';

/* ---------- Dibujos, en una caja de 120 × 120 ---------- */
const trazo = (d, extra = '') => `<path d="${d}" fill="none" stroke="${TINTA}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const huevo = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.8" fill="${TINTA}"/>`;

const ESCOBA = 'M22.0621 25.6021L11.3291 5.4162C11.0698 4.92856 11.2549 4.32307 11.7426 4.06378C12.2302 3.8045 12.8357 3.98962 13.095 4.47726L23.828 24.6632L25.3504 23.8538C27.3009 22.8167 29.7229 23.5571 30.7601 25.5077L31.4081 26.7265L38.2771 36.7808L29.5401 41.4263L26.5133 35.4432L24.7287 36.3461L27.7739 42.3655L24.0282 44.3571L19.5334 33.0391L18.886 31.8212C17.8489 29.8707 18.5894 27.4487 20.5399 26.4116L22.0621 25.6021Z';
const ROCIADOR = ['M40 19C41.1046 19 42 19.8954 42 21V42H26V21C26 19.8954 26.8954 19 28 19H40Z',
  'M14.832 6C17.7585 6 20.1305 8.41735 20.1309 11.3994C20.1309 11.7589 20.0951 12.1104 20.0293 12.4502L27.375 13.3467L26.6543 14.8164L27.375 16.2861L19.9482 17.1924C20.067 17.6412 20.1309 18.1135 20.1309 18.6006C20.1305 21.5827 17.7585 24 14.832 24C12.4403 24 10.4189 22.385 9.75977 20.167C7.5841 19.4948 6 17.4366 6 15C6 12.5632 7.58384 10.5031 9.75977 9.83105C10.4194 7.61387 12.4408 6 14.832 6Z',
  'M36.5 11C37.0523 11 37.5 11.4477 37.5 12V18H30.5V12C30.5 11.4477 30.9477 11 31.5 11H36.5Z'];
const mosquitoD = () => {
  const s = fs.readFileSync(path.join(RAIZ, 'dibujos.js'), 'utf8');
  return /"mosquito": "<path fill-rule=\\"evenodd\\" clip-rule=\\"evenodd\\" d=\\"([^\\]+)\\"/.exec(s)[1];
};

const DIBUJOS = {
  /* Balde cortado: huevos pegados a la pared y una escobilla que refriega. */
  refriega: () => `<path d="M18 34 L32 108 L88 108 L102 34 Z" fill="${CLARO}"/>` +
    trazo('M14 34 L30 110 L90 110 L106 34') +
    [[27, 50], [31, 62], [26, 69], [34, 76], [31, 87], [37, 96]].map(([x, y]) => huevo(x, y)).join('') +
    trazo('M112 8 L62 58', 'stroke-width="7"') +
    `<g transform="rotate(45 52 66)"><rect x="34" y="56" width="36" height="16" rx="3" fill="${VERDE}" stroke="${TINTA}" stroke-width="4"/>` +
    trazo('M38 74 v12 M46 74 v12 M54 74 v12 M62 74 v12 M68 74 v12', 'stroke-width="3.5"') + '</g>',
  /* Tanque con su tapa bien puesta. */
  tapa: () => `<rect x="26" y="40" width="68" height="70" rx="6" fill="${CLARO}"/>` +
    trazo('M26 40 V104 Q26 110 32 110 H88 Q94 110 94 104 V40') + trazo('M28 56 H92 M28 98 H92', 'stroke-width="3.5"') +
    `<rect x="18" y="26" width="84" height="16" rx="5" fill="${VERDE}" stroke="${TINTA}" stroke-width="5"/>` +
    trazo('M48 26 v-8 h24 v8') + trazo('M60 66 q-9 12 -9 17 a9 9 0 0 0 18 0 q0 -5 -9 -17 z', 'stroke-width="3.5"'),
  /* Balde y botella boca abajo. */
  voltea: () => `<path d="M14 98 L24 48 L56 48 L66 98 Z" fill="${CLARO}"/>` + trazo('M14 98 L24 48 L56 48 L66 98') +
    trazo('M9 104 H71', 'stroke-width="9"') + trazo('M4 112 H116') +
    trazo('M80 34 H104 V74 Q104 82 96 88 V100 H88 V88 Q80 82 80 74 Z') + `<rect x="85" y="100" width="14" height="10" fill="${VERDE}" stroke="${TINTA}" stroke-width="3"/>` +
    trazo('M26 32 Q40 10 64 22', `stroke="${VERDE}"`) + trazo('M64 22 l-13 -1 M64 22 l-2 -13', `stroke="${VERDE}"`),
  /* Escoba y canaleta. */
  limpia: () => `<g transform="translate(2 -6) scale(2.5)"><path d="${ESCOBA}" fill="${TINTA}"/></g>` +
    trazo('M6 112 H114') + trazo('M22 100 h8 M40 104 h6 M14 88 h6', `stroke="${VERDE}"`),
  /* Persona en cama bajo un mosquitero; el sol recuerda que también de día. */
  mosquitero: () => `<path d="M60 14 Q40 20 18 98 H102 Q80 20 60 14 Z" fill="${CLARO}" opacity=".6"/>` +
    trazo('M60 2 V14') + trazo('M60 14 Q40 20 18 98 M60 14 Q80 20 102 98') +
    trazo('M60 14 Q50 22 39 98 M60 14 V98 M60 14 Q70 22 81 98 M39 40 Q60 47 81 40 M31 58 Q60 66 89 58 M25 76 Q60 85 95 76', 'stroke-width="1.6"') +
    `<ellipse cx="60" cy="14" rx="9" ry="3.5" fill="${VERDE}" stroke="${TINTA}" stroke-width="3"/>` +
    trazo('M14 110 V88 M14 100 H106 M106 110 V94', 'stroke-width="6"') +
    `<circle cx="30" cy="86" r="8" fill="${TINTA}"/><path d="M38 98 Q40 82 58 84 L96 88 Q102 90 102 98 Z" fill="${VERDE}"/>` +
    `<circle cx="104" cy="16" r="9" fill="${AMARILLO}" stroke="${TINTA}" stroke-width="3"/>` + trazo('M104 0 v3 M104 29 v3 M88 16 h3 M117 16 h3 M93 5 l2 2 M115 5 l-2 2 M93 27 l2 -2 M115 27 l-2 -2', 'stroke-width="2.5"'),
  repelente: () => `<g transform="translate(0 0) scale(2.5)">${ROCIADOR.map(d => `<path d="${d}" fill="${TINTA}"/>`).join('')}</g>`,
  /* Polo de manga larga y pantalón largo. */
  ropa: () => `<path d="M38 8 L50 8 Q60 18 70 8 L82 8 L112 22 L104 62 L92 58 L90 34 L90 62 L30 62 L30 34 L28 58 L16 62 L8 22 Z" fill="${VERDE}" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M34 66 H86 L92 116 H68 L60 82 L52 116 H28 Z" fill="${CLARO}" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/>`,
  sinMosquito: () => `<circle cx="60" cy="60" r="56" fill="#fff"/><g transform="translate(12 12) scale(2)"><path fill-rule="evenodd" d="${mosquitoD()}" fill="${TINTA}"/></g>` +
    `<circle cx="60" cy="60" r="54" fill="none" stroke="${ROJO}" stroke-width="9"/><path d="M22 22 L98 98" stroke="${ROJO}" stroke-width="9" fill="none"/>`
};
const dibujo = (id, x, y, lado) => `<g transform="translate(${x} ${y}) scale(${lado / 120})">${DIBUJOS[id]()}</g>`;

/* ---------- Hojas ---------- */
const ANCHO = 1240, ALTO = 1754;
const letras = (x, y, lineas, tam, { peso = 600, color = TINTA, alto = 1.22, centro = false } = {}) =>
  lineas.map((l, i) => `<text x="${x}" y="${y + i * tam * alto}" font-size="${tam}" font-weight="${peso}" fill="${color}"${centro ? ' text-anchor="middle"' : ''}>${l}</text>`).join('');
const franja = (titulos, alto, tam) => `<rect width="${ANCHO}" height="${alto}" fill="${VERDE}"/>` +
  letras(70, (alto - titulos.length * tam * 1.1) / 2 + tam * 0.86, titulos, tam, { peso: 800, color: '#fff', alto: 1.1 }) +
  dibujo('sinMosquito', ANCHO - 300, (alto - 230) / 2, 230);
const pie = () => `<rect y="${ALTO - 190}" width="${ANCHO}" height="190" fill="${AMARILLO}"/>` +
  letras(70, ALTO - 120, ['Con señal de alarma, ve al hospital. SAMU 106.'], 44, { peso: 800 }) +
  letras(70, ALTO - 55, ['Vigía Dengue · Propuesta de prueba: falta que un médico la apruebe.'], 32);
const regla = (y, titulo) => letras(70, y, [titulo], 52, { peso: 800, color: VERDE }) + `<rect x="70" y="${y + 20}" width="${ANCHO - 140}" height="7" fill="${VERDE}"/>`;

const fuente = () => [400, 600, 800].map(p => `@font-face{font-family:'Archivo';font-weight:${p};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(RAIZ, 'fuentes', `archivo-${p}.woff2`)).toString('base64')}) format('woff2')}`).join('');
const hoja = (titulo, cuerpo) => `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" font-family="Archivo, Arial, sans-serif" role="img" aria-label="${titulo}"><style>${fuente()}</style><rect width="${ANCHO}" height="${ALTO}" fill="#fff"/>${cuerpo}${pie()}</svg>\n`;

/* A: todo en una hoja, para pegar en la casa. */
function unaHoja() {
  let s = franja(['Que no críen', 'ni piquen', 'los mosquitos'], 350, 88);
  s += regla(435, 'Cada semana');
  const filas = [
    ['refriega', ['Vacía baldes, floreros y bebederos.', 'Refriega por dentro las paredes', 'y vuelve a llenar.']],
    ['tapa', ['Tapa bien los tanques con agua.']],
    ['voltea', ['Bota o voltea lo que no sirve', 'y puede juntar agua.']],
    ['limpia', ['Limpia el patio y las canaletas.']]
  ];
  const fila = ([id, lineas], y) => dibujo(id, 80, y, 150) + letras(280, y + 82 - (lineas.length - 1) * 26, lineas, 44);
  filas.forEach((f, i) => { s += fila(f, 478 + i * 156); });
  s += regla(1160, 'Si alguien tiene dengue');
  s += fila(['mosquitero', ['Que no lo piquen en toda', 'la enfermedad: mosquitero,', 'también si descansa de día.']], 1198);
  s += fila(['ropa', ['La familia: repelente autorizado', 'como dice el envase, ropa que cubra', 'y mosquitero.']], 1380);
  return hoja('Que no críen ni piquen los mosquitos', s);
}

/* B: una idea por hoja, con dibujo grande. */
function refriegaHoja() {
  let s = franja(['Refriega', 'cada semana'], 350, 96);
  s += dibujo('refriega', 270, 390, 700);
  s += letras(620, 1200, ['El mosquito pega sus huevos', 'en las paredes.'], 68, { peso: 800, centro: true });
  s += letras(620, 1390, ['Cambiar solo el agua no los quita.', 'Vacía, refriega con escobilla', 'y vuelve a llenar.'], 54, { centro: true });
  return hoja('Refriega cada semana', s);
}
function tapaHoja() {
  let s = franja(['Tapa, bota', 'y limpia'], 350, 96);
  [['tapa', ['Tapa bien', 'los tanques', 'con agua.']], ['voltea', ['Bota o voltea', 'lo que no sirve.']], ['limpia', ['Limpia el patio', 'y las canaletas.']]]
    .forEach(([id, lineas], i) => {
      const y = 400 + i * 385;
      s += dibujo(id, 90, y, 340) + letras(500, y + 190 - (lineas.length - 1) * 42, lineas, 68, { peso: 800 });
    });
  return hoja('Tapa, bota y limpia', s);
}
function piquenHoja() {
  let s = franja(['Que no', 'piquen'], 350, 96);
  s += dibujo('mosquitero', 320, 380, 600);
  s += letras(620, 1065, ['Cuida al enfermo de las picaduras', 'durante toda la enfermedad.'], 52, { peso: 800, centro: true });
  s += dibujo('repelente', 150, 1190, 230) + dibujo('ropa', 150, 1415, 140);
  s += letras(450, 1270, ['La familia también:', 'repelente autorizado, como', 'dice el envase, ropa que', 'cubra y mosquitero, incluso', 'al descansar de día.'], 50);
  return hoja('Que no piquen', s);
}

const HOJAS = { 'a-una-hoja': unaHoja, 'b1-refriega': refriegaHoja, 'b2-tapa': tapaHoja, 'b3-piquen': piquenHoja };

if (require.main === module) {
  const destino = path.join(RAIZ, 'laminas');
  fs.mkdirSync(destino, { recursive: true });
  for (const [nombre, dibujar] of Object.entries(HOJAS)) fs.writeFileSync(path.join(destino, nombre + '.svg'), dibujar());
  console.log('Listo: ' + Object.keys(HOJAS).join(', '));
}
module.exports = { HOJAS };
