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

  function ancho(t, tam, negrita) {
    const tabla = negrita ? NEGRITA : NORMAL;
    let s = 0;
    for (const c of t) {
      const base = c.normalize('NFD').charCodeAt(0);
      s += tabla[base - 32] || 556;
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

  /* bloques: {tipo:'texto', trozos, tam, gris, antes} o {tipo:'tabla', filas}.
     filas: [[{texto: [líneas], negrita, fondo: [r,g,b]}]], la primera es el encabezado. */
  function crear(bloques) {
    const paginas = [];
    let hoja = [], y = MARGEN;
    const nueva = () => { paginas.push(hoja.join('\n')); hoja = []; y = MARGEN; };
    const n = v => +v.toFixed(2);
    /* "arriba" se mide desde el borde superior de la hoja. */
    const escribir = (linea, x, arriba, tam) => {
      let cx = x;
      linea.forEach((p, i) => {
        const t = (i ? ' ' : '') + p.texto;
        hoja.push(`BT /${p.negrita ? 'F2' : 'F1'} ${tam} Tf ${n(cx)} ${n(ALTO - arriba)} Td ${cadena(t)} Tj ET`);
        cx += ancho(t, tam, p.negrita);
      });
    };

    for (const b of bloques) {
      if (b.tipo === 'texto') {
        const tam = b.tam || 9, alto = tam * 1.35;
        y += b.antes || 0;
        for (const l of lineas(b.trozos, tam, UTIL)) {
          if (y + alto > ALTO - MARGEN) nueva();
          hoja.push(`${b.gris ? '0.35' : '0'} g`);
          escribir(l, MARGEN, y + tam, tam);
          y += alto;
        }
        continue;
      }
      const tam = 8.5, alto = 10.5, rel = 3;
      const columnas = Math.max(...b.filas.map(f => f.length));
      const primera = UTIL * 0.13, otra = (UTIL - primera) / (columnas - 1);
      const medidas = b.filas.map(f => {
        const celdas = f.map((c, i) => c.texto.flatMap(t => lineas([{ texto: t, negrita: c.negrita }], tam, (i ? otra : primera) - 2 * rel)));
        return { f, celdas, h: Math.max(1, ...celdas.map(c => c.length)) * alto + 2 * rel + 1 };
      });
      y += b.antes || 0;
      const fila = m => {
        let x = MARGEN;
        m.f.forEach((c, i) => {
          const w = i ? otra : primera;
          const caja = `${n(x)} ${n(ALTO - y - m.h)} ${n(w)} ${n(m.h)} re`;
          if (c.fondo) hoja.push(`${c.fondo.join(' ')} rg ${caja} f`);
          hoja.push(`0.4 G 0.5 w ${caja} S`, '0 g');
          m.celdas[i].forEach((l, k) => escribir(l, x + rel, y + rel + tam + k * alto, tam));
          x += w;
        });
        y += m.h;
      };
      medidas.forEach((m, i) => {
        /* Una fila no se parte; en la hoja siguiente se repite el encabezado. */
        if (y + m.h > ALTO - MARGEN) { nueva(); if (i) fila(medidas[0]); }
        fila(m);
      });
    }
    nueva();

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

  /* Lee la misma hoja que se imprime, para que el PDF diga lo mismo. */
  const FONDOS = { febril: [1, 0.953, 0.627], critica: [1, 0.788, 0.722], recuperacion: [0.788, 0.925, 0.769] };

  function trozos(nodo, negrita, r) {
    for (const h of nodo.childNodes) {
      if (h.nodeType === 3) { if (h.nodeValue.trim()) r.push({ texto: h.nodeValue, negrita }); }
      else trozos(h, negrita || h.nodeName === 'B' || h.nodeName === 'STRONG', r);
    }
    return r;
  }
  /* Las líneas de una celda van separadas por <br>. */
  function renglonesCelda(celda) {
    const r = [''];
    for (const h of celda.childNodes) {
      if (h.nodeName === 'BR') r.push('');
      else r[r.length - 1] += h.textContent;
    }
    return r.map(t => t.trim()).filter(Boolean);
  }

  function bloquesDe(nodo, r = []) {
    for (const h of nodo.children) {
      const clase = h.getAttribute('class') || '';
      if (h.nodeName === 'H1') r.push({ tipo: 'texto', trozos: trozos(h, true, []), tam: 16 });
      else if (h.nodeName === 'TABLE') {
        r.push({ tipo: 'tabla', antes: 6, filas: [...h.querySelectorAll('tr')].map(tr => [...tr.children].map((c, i) => ({
          texto: renglonesCelda(c), negrita: c.nodeName === 'TH' || i === 0, fondo: FONDOS[c.getAttribute('class')]
        }))) });
      } else if (h.nodeName === 'P') {
        const pie = clase === 'pie';
        /* Los datos del paciente van separados por un punto, para que no se junten. */
        const partes = clase === 'datos' ? [...h.children].flatMap((c, i) => trozos(c, false, i ? [{ texto: '·' }] : [])) : trozos(h, false, []);
        r.push({ tipo: 'texto', trozos: partes, tam: pie ? 7.5 : 9, gris: pie, antes: 5 });
      } else if (h.nodeName === 'LI') r.push({ tipo: 'texto', trozos: [{ texto: '• ' + [...h.children].map(c => c.textContent).join(' ') }], tam: 9 });
      else bloquesDe(h, r);
    }
    return r;
  }

  const api = { crear, lineas, ancho, desdeHoja: nodo => crear(bloquesDe(nodo)) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Pdf = api;
})(typeof window !== 'undefined' ? window : globalThis);
