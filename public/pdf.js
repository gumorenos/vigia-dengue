/* Arma un archivo PDF de la hoja de la cartilla en el propio celular, sin librerías
   ni servidor. Hace falta porque «imprimir» del navegador no funciona en varias
   formas de abrir la app (instalada en iPhone, o dentro de WhatsApp). */
(function (raiz) {
  'use strict';

  /* A4 echado, en puntos. */
  const ANCHO = 842, ALTO = 595, MARGEN = 28, UTIL = ANCHO - 2 * MARGEN;

  /* Anchos de Helvetica (milésimas del tamaño), caracteres 32 a 126. */
  const NORMAL = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const NEGRITA = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
    722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
    556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

  /* Lo que WinAnsi guarda en un sitio distinto a Unicode. */
  const ESPECIALES = { '€': 128, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '…': 133 };

  function limpio(t) {
    return String(t).normalize('NFC').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/\s+/g, ' ')
      .replace(/[^\x20-\x7e\xa0-\xff€‘’“”•–—…]/gu, '?');
  }

  /* Signos fuera de la tabla que no miden como una letra. */
  const SUELTOS = { '·': 278, '°': 400, '—': 1000, '…': 1000, '•': 350 };

  function ancho(t, tam, negrita) {
    const tabla = negrita ? NEGRITA : NORMAL;
    let s = 0;
    for (const c of t) {
      const base = c.normalize('NFD').charCodeAt(0);
      s += SUELTOS[c] || tabla[base - 32] || 556;
    }
    return s * tam / 1000;
  }

  /* Texto entre paréntesis de PDF, solo con ASCII para que las posiciones cuadren. */
  function cadena(t) {
    let r = '';
    for (const c of t) {
      const n = ESPECIALES[c] || c.charCodeAt(0);
      if (c === '(' || c === ')' || c === '\\') r += '\\' + c;
      else r += n < 127 ? c : '\\' + n.toString(8).padStart(3, '0');
    }
    return `(${r})`;
  }

  /* Parte en líneas un texto hecho de trozos, cada uno normal o en negrita. */
  function lineas(trozos, tam, max) {
    const palabras = [];
    for (const tr of trozos) for (const p of limpio(tr.texto).split(' ')) {
      if (!p) continue;
      let resto = p;
      /* Una palabra más ancha que la columna se corta. */
      while (resto.length > 1 && ancho(resto, tam, tr.negrita) > max) {
        let n = resto.length - 1;
        while (n > 1 && ancho(resto.slice(0, n), tam, tr.negrita) > max) n--;
        palabras.push({ texto: resto.slice(0, n), negrita: !!tr.negrita });
        resto = resto.slice(n);
      }
      palabras.push({ texto: resto, negrita: !!tr.negrita });
    }
    const r = [];
    let linea = [], usado = 0;
    for (const p of palabras) {
      const w = ancho(p.texto, tam, p.negrita), hueco = linea.length ? ancho(' ', tam, p.negrita) : 0;
      if (linea.length && usado + hueco + w > max) { r.push(linea); linea = []; usado = 0; }
      usado += (linea.length ? hueco : 0) + w;
      linea.push(p);
    }
    if (linea.length) r.push(linea);
    return r;
  }

  const NEGRO = [0.067, 0.067, 0.067], GRIS = [0.33, 0.33, 0.33], ROJO = [0.753, 0.224, 0.169];
  /* Color de cabecera de cada fase de la cartilla. */
  const FASES = { Febril: [0.992, 0.945, 0.78], 'Crítica': [0.984, 0.863, 0.827], 'Recuperación': [0.863, 0.937, 0.863] };
  const TINTE_CRITICA = [0.992, 0.953, 0.941];
  /* Alto reservado abajo para el pie, y alto de cada renglón de la tabla. */
  const PIE = 18, RENGLON = 10;

  /* Hoja A4 echada: datos, resumen de lo último, tabla por días y señales de
     alarma. Si no entra, sigue en otra hoja repitiendo el nombre y los días.
     `m` sale de Vistas.modeloHoja. */
  function hoja(m) {
    const paginas = [];
    let ops = [], y = MARGEN;
    const limite = ALTO - MARGEN - PIE;
    const n = v => +v.toFixed(2);
    /* "y" se mide desde el borde superior de la hoja. */
    const caja = (x, arriba, w, h, fondo, borde, grosor) => {
      const r = `${n(x)} ${n(ALTO - arriba - h)} ${n(w)} ${n(h)} re`;
      if (fondo) ops.push(`${fondo.join(' ')} rg ${r} f`);
      if (borde) ops.push(`${borde.join(' ')} RG ${grosor} w ${r} S`);
    };
    const raya = (arriba, color, grosor) => ops.push(`${color.join(' ')} RG ${grosor} w ${MARGEN} ${n(ALTO - arriba)} m ${MARGEN + UTIL} ${n(ALTO - arriba)} l S`);
    const escribir = (linea, x, base, tam, color) => {
      let cx = x;
      linea.forEach((p, i) => {
        const t = (i ? ' ' : '') + p.texto;
        ops.push(`${(color || NEGRO).join(' ')} rg BT /${p.negrita ? 'F2' : 'F1'} ${tam} Tf ${n(cx)} ${n(ALTO - base)} Td ${cadena(t)} Tj ET`);
        cx += ancho(t, tam, p.negrita);
      });
    };
    const anchoLinea = (l, tam) => l.reduce((s, p, i) => s + ancho((i ? ' ' : '') + p.texto, tam, p.negrita), 0);
    /* Escribe un párrafo desde `arriba` y devuelve su alto. */
    const parrafo = (trozos, x, arriba, w, tam, opc) => {
      const o = opc || {}, alto = tam * 1.3;
      const ls = lineas(trozos, tam, w);
      ls.forEach((l, i) => escribir(l, o.derecha ? x + w - anchoLinea(l, tam) : x, arriba + tam + i * alto, tam, o.color));
      return ls.length * alto;
    };
    const t = (texto, negrita) => [{ texto, negrita }];

    const nueva = () => {
      paginas.push(ops); ops = []; y = MARGEN;
      y += parrafo(t(`${m.nombre} · continuación${m.ejemplo ? ' · DATOS DE EJEMPLO' : ''}`, true), MARGEN, y, UTIL, 11) + 6;
    };
    const asegurar = h => { if (y + h > limite) { nueva(); return true; } return false; };

    /* Encabezado: nombre grande a la izquierda y datos a la derecha. */
    let izq = y + parrafo(t(`CARTILLA DE SEGUIMIENTO DE DENGUE${m.ejemplo ? ' · DATOS DE EJEMPLO' : ''}`, true), MARGEN, y, 330, 8, { color: GRIS }) + 2;
    izq += parrafo(t(m.nombre, true), MARGEN, izq, 330, 20);
    let der = y;
    for (const d of m.datos) der += parrafo(t(d), MARGEN + 344, der, UTIL - 344, 9, { derecha: true });
    y = Math.max(izq, der) + 5;
    caja(MARGEN, y, UTIL, 2.4, NEGRO);
    y += 10;

    /* Resumen: seis cuadros. */
    const hueco = 7, wr = (UTIL - hueco * (m.resumen.length - 1)) / m.resumen.length, dentro = wr - 16;
    const cuadros = m.resumen.map(c => {
      let tam = 18;
      while (tam > 11 && ancho(limpio(c.valor), tam, true) > dentro) tam--;
      tam = Math.min(tam, 17);
      const alto = 5 + 8 * 1.3 + 1 + lineas(t(c.valor, true), tam, dentro).length * tam * 1.3 + lineas(t(c.detalle), 7.5, dentro).length * 7.5 * 1.3 + 4;
      return { ...c, tam, alto };
    });
    const altoResumen = Math.max(...cuadros.map(c => c.alto));
    cuadros.forEach((c, i) => {
      const x = MARGEN + i * (wr + hueco);
      caja(x, y, wr, altoResumen, c.alerta ? [0.992, 0.906, 0.89] : [0.933, 0.957, 0.953], c.alerta ? ROJO : null, 1.2);
      let cy = y + 5;
      cy += parrafo(t(c.titulo), x + 8, cy, dentro, 8, { color: GRIS }) + 1;
      cy += parrafo(t(c.valor, true), x + 8, cy, dentro, c.tam, { color: c.alerta ? ROJO : NEGRO });
      parrafo(t(c.detalle), x + 8, cy, dentro, 7.5, { color: GRIS });
    });
    y += altoResumen + 6;

    if (m.importante && m.importante.length) {
      y += parrafo([{ texto: 'Lo importante:', negrita: true }, { texto: m.importante.join(' · ') }], MARGEN, y, UTIL, 9.5, { color: ROJO }) + 4;
    }
    if (m.alarmas.length) {
      y += parrafo([{ texto: 'Signos de alarma anotados:', negrita: true }, { texto: m.alarmas.join(' · ') }], MARGEN, y, UTIL, 9.5, { color: ROJO }) + 4;
    }

    if (m.dias.length) {
      const primera = 138, otra = (UTIL - primera) / m.dias.length, x = i => MARGEN + primera + i * otra;
      const cabecera = () => {
        const centrado = (texto, i, arriba, tam, negrita, color) => {
          const w = ancho(limpio(texto), tam, negrita);
          parrafo(t(texto, negrita), x(i) + (otra - w) / 2, arriba, w + 1, tam, { color });
        };
        parrafo(t('Registro por día', true), MARGEN, y + 9, primera, 9);
        m.dias.forEach((d, i) => {
          if (FASES[m.fases[i]]) caja(x(i), y, otra, 37, FASES[m.fases[i]]);
          const [numero, fecha] = d.split(' · ');
          centrado(numero, i, y + 2, 9, true);
          centrado(fecha, i, y + 13, 8, false);
          if (m.fases[i]) centrado(m.fases[i], i, y + 24, 7.5, false, GRIS);
        });
        y += 37;
        raya(y, NEGRO, 1.5);
      };
      asegurar(37 + 15 + RENGLON + 4);
      cabecera();
      for (const [titulo, filas] of m.grupos) {
        if (asegurar(15 + RENGLON + 4)) cabecera();
        parrafo(t(titulo.toUpperCase(), true), MARGEN, y + 4, UTIL, 8, { color: GRIS });
        y += 15;
        raya(y, NEGRO, 0.8);
        for (const [nombre, celdas] of filas) {
          const etiqueta = lineas(t(nombre), 8.5, primera - 4);
          const cols = celdas.map(c => c.flatMap(v => lineas(t(v), 8.5, otra - 4)));
          const total = Math.max(1, etiqueta.length, ...cols.map(c => c.length));
          let desde = 0;
          while (desde < total) {
            const caben = Math.floor((limite - y - 4) / RENGLON);
            /* Una fila se parte solo si es más alta que una hoja entera. */
            if (caben < 1 || (caben < total - desde && total - desde <= 40)) { nueva(); cabecera(); continue; }
            const k = Math.min(caben, total - desde), h = k * RENGLON + 4;
            m.fases.forEach((f, i) => { if (f === 'Crítica') caja(x(i), y, otra, h, TINTE_CRITICA); });
            const nombres = etiqueta.slice(desde, desde + k), sube = (k - nombres.length) * RENGLON / 2;
            nombres.forEach((l, j) => escribir(l, MARGEN, y + 9.7 + sube + j * RENGLON, 8.5));
            cols.forEach((c, i) => {
              const parte = c.slice(desde, desde + k), baja = (k - parte.length) * RENGLON / 2;
              parte.forEach((l, j) => escribir(l, x(i) + (otra - anchoLinea(l, 8.5)) / 2, y + 9.7 + baja + j * RENGLON, 8.5));
            });
            /* Con muchos días, una línea fina separa las columnas. */
            if (m.dias.length > 7) m.dias.forEach((d, i) => caja(x(i), y + 2, 0.5, h - 4, [0.85, 0.85, 0.85]));
            y += h;
            raya(y, [0.73, 0.73, 0.73], 0.5);
            desde += k;
          }
        }
      }
    }

    for (const [titulo, filas] of [[m.atencionTitulo, m.atenciones || []], [m.fueraTitulo, m.fuera]]) {
      if (!filas.length) continue;
      asegurar(40);
      y += 8 + parrafo(t(titulo, true), MARGEN, y + 8, UTIL, 9);
      for (const f of filas) {
        asegurar(lineas(t(f), 8.5, UTIL).length * RENGLON);
        y += parrafo(t(f), MARGEN, y, UTIL, 8.5);
      }
    }

    /* Recuadro rojo con las señales para ir al hospital. */
    const aviso = [{ texto: 'Signos de alarma, acudir de inmediato al hospital:', negrita: true }, { texto: `${m.signos} ${m.peligro}` }];
    const altoAviso = lineas(aviso, 8.5, UTIL - 16).length * 8.5 * 1.3 + 8;
    y += 5;
    asegurar(altoAviso);
    caja(MARGEN, y, UTIL, altoAviso, null, ROJO, 1.5);
    parrafo(aviso, MARGEN + 8, y + 4, UTIL - 16, 8.5);
    paginas.push(ops);

    paginas.forEach((p, i) => {
      ops = p;
      const hojaDe = paginas.length > 1 ? ` Hoja ${i + 1} de ${paginas.length}.` : '';
      parrafo(t(m.pie + hojaDe), MARGEN, limite + 6, 530, 7, { color: GRIS });
      parrafo(t(m.credito), MARGEN + 540, limite + 6, UTIL - 540, 7, { color: GRIS, derecha: true });
    });
    return archivo(paginas.map(p => p.join('\n')));
  }

  function archivo(paginas) {
    const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', null,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
    const hijos = [];
    for (const p of paginas) {
      hijos.push(`${objetos.length + 1} 0 R`);
      objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objetos.length + 2} 0 R >>`);
      objetos.push(`<< /Length ${p.length} >>\nstream\n${p}\nendstream`);
    }
    objetos[1] = `<< /Type /Pages /Kids [${hijos.join(' ')}] /Count ${paginas.length} >>`;
    let pdf = '%PDF-1.4\n';
    const sitios = objetos.map((o, i) => { const s = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return s; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${sitios.map(s => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}`;
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(pdf, c => c.charCodeAt(0));
  }

  const api = { hoja, lineas, ancho };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Pdf = api;
})(typeof window !== 'undefined' ? window : globalThis);
