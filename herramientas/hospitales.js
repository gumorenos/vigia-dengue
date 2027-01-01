'use strict';
/* Arma public/hospitales.js con dos fuentes:
     1. El registro RENIPRESS de Susalud (datos abiertos), en CSV separado por «;».
     2. data/uviclin-AAAA-MM-DD.csv, los establecimientos con unidad de dengue
        (UVICLIN) copiados del tablero de camas del Minsa.
     3. data/camas-AAAA-MM-DD.csv, las camas por establecimiento del mismo
        tablero: hospitalización (todas las enfermedades) y unidad de dengue.
   Uso:
     node herramientas/hospitales.js RENIPRESS.csv 2026-11-30 data/uviclin-2026-12-29.csv data/camas-2026-12-29.csv
   El CSV del registro no se guarda en el repositorio: pesa mucho y cambia.
   También escribe public/distritos.js, desde data/distritos-2020.json
   (IGN, publicados por OCHA, licencia CC BY-IGO). */
const fs = require('node:fs');
const path = require('node:path');

/* Lector de CSV con comillas dobles, como las que usa el registro. */
function filas(texto, sep = ';') {
  const out = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); out.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); out.push(fila); }
  const cabeza = out.shift().map(x => x.replace(/^\uFEFF/, '').trim());
  return out.filter(f => f.length > 1).map(f => Object.fromEntries(cabeza.map((k, i) => [k, (f[i] || '').trim()])));
}

const PUBLICOS = { MINSA: 'M', 'GOBIERNO REGIONAL': 'R', ESSALUD: 'E' };
/* Hospitales para un solo tipo de atención: no sirven como lista general. */
/* \b antes de MENTAL: sin eso, «Departamental» dejaba fuera a hospitales
   generales como los de Cusco y Huancavelica. */
const ESPECIALIDAD = /\bMENTAL|PSIQUI|OFTALMO|REHABILITACI|GERIATR|VICTOR LARCO|MATERNO|MADRE NI|PEDIATR|ESPECIALIDADES QUIR|MEDICINA INTERNA|ALTA COMPLEJIDAD|NEOPL|ONCOL/;
/* Rebagliati y Almenara figuran como III-2 (instituto), pero son hospitales generales. */
const TAMBIEN = new Set(['00008720', '00009251']);
const sinTildes = t => t.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VALDIZAN_LIMA = ch => ch.CATEGORIA === 'III-E' && /HERMILIO VALDIZAN/.test(ch.NOMBRE);
function esHospital(f) {
  if (!PUBLICOS[f.INSTITUCION]) return false;
  if (TAMBIEN.has(f.COD_IPRESS)) return true;
  if (!/^(II-1|II-2|II-E|III-1|III-E)$/.test(f.CATEGORIA)) return false;
  return !ESPECIALIDAD.test(sinTildes(f.NOMBRE)) && !VALDIZAN_LIMA(f);
}

/* El registro viene en mayúsculas y casi sin tildes. */
const TILDES = {
  aa: 'AA', ancash: 'Áncash', ancon: 'Ancón', apurimac: 'Apurímac', apostol: 'Apóstol', arriola: 'Arriola', belen: 'Belén', carrion: 'Carrión', cesar: 'César', concepcion: 'Concepción', constitucion: 'Constitución', essalud: 'EsSalud', felix: 'Félix', guzman: 'Guzmán', hipolito: 'Hipólito', huanuco: 'Huánuco', huaycan: 'Huaycán', jesus: 'Jesús', jose: 'José', junin: 'Junín', lurin: 'Lurín', maria: 'María', martin: 'Martín', peru: 'Perú', ramon: 'Ramón', raul: 'Raúl', santa: 'Santa', tomas: 'Tomás', victor: 'Víctor', ii: 'II', iii: 'III', iv: 'IV', clas: 'CLAS'
};
const CHICAS = new Set(['de', 'del', 'y', 'e']);
const ARTICULOS = new Set(['la', 'las', 'el', 'los']);
function nombrePropio(t) {
  return t.toLowerCase().replace(/\s+/g, ' ').trim().split(' ').map((p, i, todas) => {
    const limpia = p.replace(/[^a-záéíóúñü]/g, '');
    if (TILDES[limpia]) return p.replace(limpia, TILDES[limpia]);
    /* «de la», «de los»: el artículo solo va en minúscula después de «de». */
    if (i > 0 && (CHICAS.has(p) || (ARTICULOS.has(p) && todas[i - 1] === 'de'))) return p;
    return p.replace(/[a-záéíóúñü]/, c => c.toUpperCase()).replace(/([-.("\/])([a-záéíóúñü])/g, (m, s, c) => s + c.toUpperCase());
  }).join(' ');
}
function nombre(f, hosp) {
  let n = f.NOMBRE.toUpperCase()
    .replace(/["“”]/g, ' ')
    .replace(/UNIDAD EJECUTORA|^AIS\b|\bE\.\s*S\.?(?=\s)|- ?RED ASISTENCIAL.*$|ESPECIALIZADO EN .*$/g, ' ')
    .replace(/\b(II|III|I)\s?-\s?([1-4E]|I)\b|\bIIE\b/g, ' ')
    .replace(/\bHOSP\.(?=\s)/, 'HOSPITAL')
    .replace(/- ?ESSALUD\b|\bESSALUD ?-/g, ' ')
    .replace(/^\s*ESSALUD\b/, ' ')
    .replace(/\bNAC\./, 'NACIONAL')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.\-–]+|[\s.\-–]+$/g, '');
  n = n.replace(/\s+[-–]\s+/g, ' - ').replace(/\bC\.\s?S\.\s?/, 'CENTRO DE SALUD ');
  if (hosp && !/HOSPITAL|INSTITUTO|CL[IÍ]NICA/.test(n)) n = 'HOSPITAL ' + n;
  if (!hosp && !/CENTRO|HOSPITAL|POLICL|PUESTO/.test(n)) n = 'CENTRO DE SALUD ' + n.replace(/^CLAS\s+/, '');
  return nombrePropio(n).replace(/^Hospital de Apoyo (Ii?i?|II) /, 'Hospital de Apoyo ').replace(/\b(Ii|Iii|Iv)\b/g, m => m.toUpperCase());
}

const AREAS = {
  AMAZONAS: '41', ANCASH: '43', APURIMAC: '83', AREQUIPA: '54', AYACUCHO: '66', CAJAMARCA: '76', CALLAO: '1', CUSCO: '84', HUANCAVELICA: '67', HUANUCO: '62', ICA: '56', JUNIN: '64', 'LA LIBERTAD': '44', LAMBAYEQUE: '74', LIMA: '1', LORETO: '65', 'MADRE DE DIOS': '82', MOQUEGUA: '53', PASCO: '63', PIURA: '73', PUNO: '51', 'SAN MARTIN': '42', TACNA: '52', TUMBES: '72', UCAYALI: '61'
};
/* Devuelve el primer número que se puede marcar, o nada. */
function telefono(texto, departamento) {
  const area = AREAS[departamento];
  const largo = area === '1' ? 7 : 6;
  for (const trozo of String(texto).split(/[;,\/]| y /)) {
    let d = trozo.replace(/\(\s*\+?51\s*\)/g, '').replace(/^\s*\+51/, '').replace(/\D/g, '');
    if (/^9\d{8}$/.test(d)) return d;
    d = d.replace(/^0+/, '');
    if (area && d.length === area.length + largo && d.startsWith(area)) d = d.slice(area.length);
    if (area && d.length === largo && !/^0+$/.test(d)) return '0' + area + d;
  }
  return '';
}

/* Un punto fuera del Perú, o muy lejos de los demás de su distrito, se descarta. */
const punto = f => {
  const lat = Number(f.NORTE), lon = Number(f.ESTE);
  return lat < -0.01 && lat > -18.5 && lon < -68 && lon > -82 ? [lat, lon] : null;
};
const mediana = v => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 111 * Math.cos(a[0] * Math.PI / 180));
function centros(todas) {
  const por = {};
  for (const f of todas) { const p = punto(f); if (p) (por[f.UBIGEO] || (por[f.UBIGEO] = [])).push(p); }
  return Object.fromEntries(Object.entries(por).filter(([, l]) => l.length >= 4).map(([k, l]) => [k, [mediana(l.map(p => p[0])), mediana(l.map(p => p[1]))]]));
}

/* La lista de distritos es de 2020: Pangoa figura unido con Mazamari. */
const UNIDOS = { '120604': '120699', '120606': '120699' };
const ARREGLOS = { 'Victor Larco Herrera': 'Víctor Larco Herrera', 'San Martin de Porres': 'San Martín de Porres' };
/* Los distritos como [código, departamento, provincia, distrito]. */
function distritos(indice) {
  const orden = (a, b) => a.localeCompare(b, 'es');
  const arreglar = n => ARREGLOS[n] || n.replace(/ Del /g, ' del ');
  return Object.values(indice.departments).flatMap(d => d.districts.map(([codigo, provincia, distrito]) => [codigo, d.name, provincia, arreglar(distrito)]))
    .sort((a, b) => orden(a[1], b[1]) || orden(a[2], b[2]) || orden(a[3], b[3]));
}

/* [camas libres, camas en total] de un establecimiento, o 0 si el tablero no
   lo trae. */
function libres(total, ocupadas) {
  const hay = String(ocupadas == null ? '' : ocupadas).trim();
  /* Sin las camas ocupadas no se sabe cuántas hay libres. */
  return Number(total) && hay !== '' ? [Math.max(0, total - hay), Number(total)] : 0;
}

/* El tablero todavía usa el código antiguo del Hospital Regional de Ayacucho,
   que el registro dio de baja y reemplazó por otro. */
const MISMO = { '00003543': '00035125' };
const camasDe = c => c ? [libres(c.hosp_camas, c.hosp_ocupadas), libres(c.uviclin_camas, c.uviclin_ocupadas)] : [0, 0];

function armar(registro, uviclin, lugares, camas = []) {
  const porCama = new Map(camas.map(c => { const k = c.codigo.padStart(8, '0'); return [MISMO[k] || k, c]; }));
  const con = new Set(uviclin.map(u => u.codigo.padStart(8, '0')));
  const centro = centros(registro);
  const elegidos = registro.filter(f => f.ESTADO === 'ACTIVO' && (esHospital(f) || con.has(f.COD_IPRESS)));
  const porCodigo = new Map(lugares.map(d => [d[0], d]));
  const lista = elegidos.map(f => {
    const codigo = UNIDOS[f.UBIGEO] || f.UBIGEO;
    const donde = porCodigo.get(codigo);
    const hosp = /^(II|III)-/.test(f.CATEGORIA) ? 1 : 0;
    let p = punto(f);
    if (p && centro[f.UBIGEO] && km(p, centro[f.UBIGEO]) > 30) p = null;
    const dir = f.DIRECCION && !/^(S\/?N|-|SIN DATO|ACTUALIZAR|0)$/i.test(f.DIRECCION) ? nombrePropio(f.DIRECCION).replace(/\bS\/n\b/gi, 's/n') : '';
    /* Departamento y provincia se escriben como en la lista de distritos, para
       que la búsqueda por lugar coincida. */
    return [donde ? donde[1] : nombrePropio(f.DEPARTAMENTO), donde ? donde[2] : nombrePropio(f.PROVINCIA), donde ? donde[3] : nombrePropio(f.DISTRITO), nombre(f, hosp), hosp, PUBLICOS[f.INSTITUCION] || '', dir,
      telefono(f.TELEFONO, f.DEPARTAMENTO), p ? Number(p[0].toFixed(5)) : 0, p ? Number(p[1].toFixed(5)) : 0, con.has(f.COD_IPRESS) ? 1 : 0, codigo, ...camasDe(porCama.get(f.COD_IPRESS)), Number(f.COD_IPRESS), f.CATEGORIA || ''];
  });
  const orden = (a, b) => a.localeCompare(b, 'es');
  lista.sort((a, b) => orden(a[0], b[0]) || orden(a[1], b[1]) || b[10] - a[10] || b[4] - a[4] || orden(a[3], b[3]));
  const fuera = registro.filter(f => con.has(f.COD_IPRESS) && f.ESTADO !== 'ACTIVO');
  return { lista, fuera };
}

function archivo(lista, fechaRegistro, fechaTablero) {
  return `/* Lo escribe herramientas/hospitales.js. No editar a mano.
   Registro RENIPRESS de Susalud (datos abiertos) y tablero de camas de dengue del Minsa.
   Columnas: departamento, provincia, distrito, nombre, es hospital, institución
   (M Minsa, R Gobierno Regional, E EsSalud), dirección, teléfono, latitud,
   longitud, con UVICLIN, código del distrito, camas de hospitalización
   [libres, total] y camas de la unidad de dengue [libres, total]; 0 si el
   tablero no las trae; el código del establecimiento; y su categoría según el
   registro (I-1 a III-E). */
(function (raiz) {
  const datos = { registro: '${fechaRegistro}', tablero: '${fechaTablero}', lista: [
${lista.map(x => JSON.stringify(x)).join(',\n')}
  ] };
  if (typeof module === 'object' && module.exports) module.exports = datos; else raiz.Hospitales = datos;
})(typeof self !== 'undefined' ? self : this);
`;
}

function archivoDistritos(lugares) {
  return `/* Lo escribe herramientas/hospitales.js. No editar a mano.
   Límites administrativos: Instituto Geográfico Nacional (IGN), publicados por
   OCHA en el Humanitarian Data Exchange, licencia CC BY-IGO. Pueden no incluir
   distritos creados después de 2020.
   Columnas: código, departamento, provincia, distrito. */
(function (raiz) {
  const datos = [
${lugares.map(x => JSON.stringify(x)).join(',\n')}
  ];
  if (typeof module === 'object' && module.exports) module.exports = datos; else raiz.Distritos = datos;
})(typeof self !== 'undefined' ? self : this);
`;
}

module.exports = { filas, telefono, nombre, esHospital, distritos, armar };

if (require.main === module) {
  const [csv, fechaRegistro, csvUviclin, csvCamas] = process.argv.slice(2);
  const fechaTablero = /(\d{4}-\d{2}-\d{2})/.exec(path.basename(csvUviclin || ''));
  if (!csv || !/^\d{4}-\d{2}-\d{2}$/.test(fechaRegistro || '') || !fechaTablero || !path.basename(csvCamas || '').includes(fechaTablero[1])) {
    console.error('Uso: node herramientas/hospitales.js registro.csv AAAA-MM-DD data/uviclin-AAAA-MM-DD.csv data/camas-AAAA-MM-DD.csv (las dos del mismo día)');
    process.exit(1);
  }
  const lugares = distritos(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'distritos-2020.json'), 'utf8')));
  const { lista, fuera } = armar(filas(fs.readFileSync(csv, 'utf8')), filas(fs.readFileSync(csvUviclin, 'utf8')), lugares, filas(fs.readFileSync(csvCamas, 'utf8')));
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'distritos.js'), archivoDistritos(lugares));
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'hospitales.js'), archivo(lista, fechaRegistro, fechaTablero[1]));
  console.log(`${lista.length} establecimientos, ${lista.filter(x => x[10]).length} con UVICLIN, ${lista.filter(x => !x[7]).length} sin teléfono, ${lista.filter(x => !x[8]).length} sin punto en el mapa, ${lista.filter(x => !lugares.some(d => d[0] === x[11])).length} sin distrito conocido`);
  console.log(`Con camas de hospitalización: ${lista.filter(x => x[12]).length}. Con camas de la unidad de dengue: ${lista.filter(x => x[13]).length}. Con alguna de las dos: ${lista.filter(x => x[12] || x[13]).length}`);
  for (const f of fuera) console.log(`Con UVICLIN en el tablero pero no activo en el registro: ${f.NOMBRE} (${f.ESTADO})`);
}
