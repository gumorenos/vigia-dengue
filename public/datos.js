/* Libro de pacientes, copias de seguridad, hoja de cálculo y recordatorios.
   Sin pantalla: se prueba con `node --test pruebas/`. */
(function (raiz) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logica.js') : raiz.Logica;

  const APP = 'vigia-dengue';
  const FECHA_MAXIMA = 4102444800000; // año 2100: más allá es un dato dañado
  const RESPUESTAS = ['si', 'no', 'nose'];
  const RESULTADOS = ['Positivo', 'Negativo', 'No hecho'];
  const LEPTO = ['Sin evaluar', 'Por evaluar', 'Descartada', 'Sí'];

  const texto = (v, max) => typeof v === 'string' ? v.slice(0, max || 200) : '';
  const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
  const uno = (v, opciones) => opciones.includes(v) ? v : '';
  const idValido = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sinVacios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== ''));

  /* Todo lo que entra (memoria del celular o archivo) pasa por aquí: lo que no
     tiene la forma esperada se descarta. */
  const LIMPIAR = {
    registros: x => {
      const r = sinVacios({ fiebre: uno(x.fiebre, ['si', 'no']), temp: num(x.temp), donde: uno(x.donde, L.LUGARES_TEMP.map(l => l[0])), bajar: uno(x.bajar, ['si', 'no']), pulso: num(x.pulso), llenado: num(x.llenado), pas: num(x.pas), pad: num(x.pad) });
      if (r.pas == null || r.pad == null) { delete r.pas; delete r.pad; }
      return Object.keys(r).length ? r : null;
    },
    orina: x => {
      const color = uno(x.color, L.COLORES_ORINA);
      if (x.nose === true) return { ml: null, horas: null, color, nose: true };
      return { ml: num(x.ml), horas: num(x.horas), color };
    },
    lab: x => {
      const r = sinVacios({ hto: num(x.hto), leu: num(x.leu), plt: num(x.plt), tgo: num(x.tgo), tgp: num(x.tgp), ns1: uno(x.ns1, RESULTADOS), igm: uno(x.igm, RESULTADOS), pcr: uno(x.pcr, RESULTADOS), lepto: uno(x.lepto, LEPTO) });
      return Object.keys(r).length ? r : null;
    },
    liquidos: x => x.noTolera === true ? { ml: 0, noTolera: true } : num(x.ml) ? { ml: x.ml, ...(x.sro === true ? { sro: true } : {}) } : null,
    /* Un vómito anotado es solo su hora. */
    vomitos: () => ({}),
    remedios: x => texto(x.nombre, 80) ? { nombre: texto(x.nombre, 80), ...(num(x.mg) ? { mg: x.mg } : {}) } : null,
    atenciones: x => uno(x.atendido, ['si', 'no']) ? sinVacios({ atendido: x.atendido, donde: texto(x.donde, 120), indicaciones: texto(x.indicaciones, 500), proximo: L.fechaReal(x.proximo) ? x.proximo : '' }) : null,
    controles: x => {
      const r = {};
      for (const s of L.SIGNOS) if (x.respuestas && RESPUESTAS.includes(x.respuestas[s.id])) r[s.id] = x.respuestas[s.id];
      return Object.keys(r).length ? { respuestas: r } : null;
    },
    alarmas: x => L.SIGNOS.some(s => s.id === x.signo) ? { signo: x.signo, ...(idValido(x.control) ? { control: x.control } : {}) } : null
  };

  function limpiarPaciente(p) {
    p = p && typeof p === 'object' ? p : {};
    const f = p.ficha && typeof p.ficha === 'object' ? p.ficha : {};
    const base = L.vacio();
    const limpio = {
      id: idValido(p.id) ? p.id : nuevoId(),
      ejemplo: p.ejemplo === true,
      tocado: p.tocado === true,
      ficha: {
        nombre: texto(f.nombre, 80), edad: num(f.edad), ...(num(f.edadMeses) != null ? { edadMeses: num(f.edadMeses) } : {}), telefono: texto(f.telefono, 30), peso: num(f.peso), talla: num(f.talla),
        dm: f.dm === true, hta: f.hta === true, gestante: f.gestante === true, obesidad: f.obesidad === true, riesgoSocial: f.riesgoSocial === true,
        ...Object.fromEntries(L.OTROS_RIESGOS.map(([clave]) => [clave, f[clave] === true])),
        otro: texto(f.otro), medicamentos: texto(f.medicamentos, 500),
        inicio: L.fechaReal(f.inicio) ? f.inicio : '',
        metaLiquidos: num(f.metaLiquidos) || null
      }
    };
    if (L.fechaReal(f.nacimiento)) limpio.ficha = L.conEdad({ ...limpio.ficha, nacimiento: f.nacimiento }, Date.now());
    if (f.exposicion && typeof f.exposicion === 'object') {
      const e = { ts: num(f.exposicion.ts) || 0 };
      for (const q of L.PREGUNTAS_LEPTO) e[q.id] = f.exposicion[q.id] === 'si' || f.exposicion[q.id] === 'no' ? f.exposicion[q.id] : '';
      limpio.ficha.exposicion = e;
    }
    /* Vínculo con el médico: la llave para enviar. No sale en la copia. */
    const v = p.vinculo;
    if (v && typeof v === 'object' && /^[A-Za-z0-9_-]{20,100}$/.test(v.token || '')) {
      limpio.vinculo = { token: v.token, consultorio: texto(v.consultorio, 80), desde: num(v.desde) || 0, enviado: num(v.enviado) || 0, pendiente: v.pendiente === true };
    }
    /* «Cuidar desde otro celular»: la llave del vínculo y la de cifrado. Tampoco salen en la copia. */
    const fam = p.familia;
    if (fam && typeof fam === 'object' && /^[A-Za-z0-9_-]{20,100}$/.test(fam.token || '') && /^[A-Za-z0-9_-]{43}$/.test(fam.llave || '')) {
      limpio.familia = { token: fam.token, llave: fam.llave, desde: num(fam.desde) || 0, enviado: num(fam.enviado) || 0, firma: typeof fam.firma === 'string' ? fam.firma.slice(0, 30000) : '',
        marcas: (Array.isArray(fam.marcas) ? fam.marcas : []).filter(x => typeof x === 'string').slice(0, 60).map(x => x.slice(0, 200)), miradores: num(fam.miradores) || 0, conAvisos: num(fam.conAvisos) || 0 };
    }
    for (const clave of Object.keys(LIMPIAR)) {
      limpio[clave] = (Array.isArray(p[clave]) ? p[clave] : base[clave]).map(x => {
        if (!x || typeof x !== 'object' || !(Number.isFinite(x.ts) && x.ts >= 0 && x.ts <= FECHA_MAXIMA)) return null;
        const datos = LIMPIAR[clave](x);
        return datos && { id: idValido(x.id) ? x.id : nuevoId(), ts: x.ts, ...datos };
      }).filter(Boolean);
    }
    /* Lo que se quitó a propósito (ver unir). */
    limpio.borrados = (Array.isArray(p.borrados) ? p.borrados : [])
      .filter(b => b && idValido(b.id) && Object.prototype.hasOwnProperty.call(LIMPIAR, b.lista) && Number.isFinite(b.ts) && b.ts >= 0 && b.ts <= FECHA_MAXIMA)
      .map(b => ({ id: b.id, lista: b.lista, ts: b.ts })).slice(-500);
    return limpio;
  }

  const paciente = extra => limpiarPaciente({ ...L.vacio(), id: nuevoId(), ...extra });

  function limpiarRecordatorios(r) {
    const horas = r && Array.isArray(r.horas) ? r.horas.filter(horaValida) : [];
    return { horas: horas.length ? [...new Set(horas)].sort() : ['08:00', '14:00', '20:00'] };
  }
  const horaValida = h => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

  /* Acepta el libro actual o los datos sueltos del prototipo (un paciente). */
  function limpiarLibro(x) {
    const libro = { version: 2, activo: null, pacientes: [], recordatorios: limpiarRecordatorios(x && x.recordatorios) };
    if (x && Array.isArray(x.pacientes)) libro.pacientes = x.pacientes.map(limpiarPaciente);
    else if (x && x.ficha && !(x.ejemplo && !x.tocado)) libro.pacientes = [limpiarPaciente(x)];
    const activo = x && libro.pacientes.find(p => p.id === x.activo);
    libro.activo = activo ? activo.id : libro.pacientes[0] ? libro.pacientes[0].id : null;
    return libro;
  }

  /* Los datos de ejemplo no van en la copia. */
  function copia(libro, ahora) {
    return JSON.stringify({ app: APP, version: 2, creado: new Date(ahora).toISOString(), recordatorios: libro.recordatorios, pacientes: libro.pacientes.filter(p => !p.ejemplo).map(({ vinculo, familia, ...p }) => p) });
  }

  function leerCopia(contenido) {
    let x;
    try { x = JSON.parse(contenido); } catch (e) { throw new Error('El archivo no es una copia de Vigía Dengue.'); }
    if (!x || x.app !== APP || !Array.isArray(x.pacientes)) throw new Error('El archivo no es una copia de Vigía Dengue.');
    if (x.version !== 2) throw new Error('La copia es de otra versión de la app.');
    const libro = limpiarLibro(x);
    libro.pacientes.forEach(p => { delete p.vinculo; delete p.familia; });
    if (!libro.pacientes.length) throw new Error('La copia no tiene pacientes.');
    return libro;
  }

  /* Suma lo de la copia sin borrar ni cambiar lo que ya está en el celular. Lo que
     se quitó a propósito no vuelve: una corrección vale más que una copia anterior. */
  function unir(libro, otro) {
    const res = limpiarLibro(JSON.parse(JSON.stringify(libro)));
    let pacientes = 0, anotaciones = 0, omitidas = 0, porEnviar = false;
    for (const p of otro.pacientes) {
      const mio = res.pacientes.find(x => x.id === p.id);
      if (!mio) { res.pacientes.push(p); pacientes++; continue; }
      const quitado = new Set(mio.borrados.map(b => b.lista + ':' + b.id));
      /* Una señal cuyo "Sí" ya se corrigió en este celular. */
      const corregida = a => mio.controles.some(c => (a.control === c.id || a.ts === c.ts) && c.respuestas[a.signo] !== 'si');
      for (const clave of Object.keys(LIMPIAR)) {
        const ya = new Set(mio[clave].map(x => x.id));
        for (const x of p[clave]) {
          if (ya.has(x.id)) continue;
          if (quitado.has(clave + ':' + x.id) || (clave === 'alarmas' && corregida(x))) { omitidas++; continue; }
          mio[clave].push(x); anotaciones++;
          /* Lo recuperado también tiene que llegar al consultorio. */
          if (mio.vinculo) mio.vinculo.pendiente = porEnviar = true;
        }
      }
      /* Se guarda también lo quitado en la copia, si aquí no está. */
      for (const b of p.borrados) {
        if (!quitado.has(b.lista + ':' + b.id) && !mio[b.lista].some(x => x.id === b.id)) mio.borrados.push(b);
      }
      mio.borrados = mio.borrados.slice(-500);
    }
    /* Las horas de aviso de la copia vuelven si aquí siguen las de fábrica. */
    const fabrica = limpiarRecordatorios().horas.join();
    if (otro.recordatorios && res.recordatorios.horas.join() === fabrica) res.recordatorios = limpiarRecordatorios(otro.recordatorios);
    if (!res.activo && res.pacientes[0]) res.activo = res.pacientes[0].id;
    return { libro: res, pacientes, anotaciones, omitidas, porEnviar };
  }

  /* Una fila por dato, para abrir en una hoja de cálculo. */
  function csv(p) {
    const filas = [['Fecha', 'Hora', 'Día de enfermedad', 'Dato', 'Valor', 'Unidad']];
    const datos = [];
    const agregar = (x, dato, valor, unidad) => { if (valor != null && valor !== '') datos.push({ ts: x.ts, dato, valor, unidad: unidad || '' }); };
    for (const r of p.registros) {
      agregar(r, 'Fiebre', r.fiebre ? (r.fiebre === 'si' ? 'Sí' : 'No') + (L.fiebreDudosa(r, p.registros) ? ' (revisar)' : '') : null);
      agregar(r, 'Temperatura', r.temp, '°C'); agregar(r, 'Temperatura medida en', r.donde, ''); agregar(r, 'Tomó algo para la fiebre', r.bajar ? (r.bajar === 'si' ? 'Sí' : 'No') : null); agregar(r, 'Pulso', r.pulso, 'por minuto'); agregar(r, 'Llenado capilar', r.llenado, 's');
      agregar(r, 'Presión máxima', r.pas, 'mmHg'); agregar(r, 'Presión mínima', r.pad, 'mmHg');
    }
    for (const o of p.orina) {
      agregar(o, 'Orina', o.nose ? 'No sabe si orinó' : o.ml == null ? 'Sin medir' : o.ml, o.ml == null ? '' : 'mL');
      agregar(o, 'Horas desde la orina anterior', o.horas, 'h'); agregar(o, 'Flujo urinario', L.flujoUrinario(o.ml, p.ficha.peso, o.horas), 'mL/kg/h'); agregar(o, 'Color de orina', o.color);
    }
    for (const x of p.liquidos) {
      if (x.noTolera) agregar(x, 'No pudo tomar o vomitó', 'Sí', '');
      else agregar(x, x.sro ? 'Suero oral tomado' : 'Líquido tomado', x.ml, 'mL');
    }
    for (const x of p.vomitos || []) agregar(x, 'Vómito', 'Sí', '');
    for (const x of p.remedios || []) agregar(x, 'Remedio tomado: ' + x.nombre, x.mg || '', x.mg ? 'mg' : '');
    for (const l of p.lab) {
      agregar(l, 'Hematocrito', l.hto, '%'); agregar(l, 'Leucocitos', l.leu, '/mm3'); agregar(l, 'Plaquetas', l.plt, '/mm3');
      agregar(l, 'TGO', l.tgo, 'U/L'); agregar(l, 'TGP', l.tgp, 'U/L'); agregar(l, 'NS1', l.ns1); agregar(l, 'IgM', l.igm); agregar(l, 'PCR', l.pcr); agregar(l, 'Leptospirosis', l.lepto);
    }
    for (const a of p.atenciones || []) {
      agregar(a, 'Atención en un servicio de salud', a.atendido === 'si' ? 'Sí' : 'No');
      agregar(a, 'Lugar de atención', a.donde); agregar(a, 'Indicaciones', a.indicaciones); agregar(a, 'Próximo control', L.fechaDMA(a.proximo));
    }
    for (const a of L.senales(p)) agregar(a, 'Signo de alarma', L.textoSenal(a));
    for (const x of L.porFecha(datos)) filas.push([L.fechaDMA(L.fechaLocal(x.ts)), L.horaLocal(x.ts), L.diaEnfermedad(p.ficha.inicio, x.ts) ?? '', x.dato, x.valor, x.unidad]);
    const celda = v => {
      let t = String(v);
      if (/^[=+\-@\t\r]/.test(t) && typeof v !== 'number') t = "'" + t;
      return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    return '\ufeff' + filas.map(f => f.map(celda).join(',')).join('\r\n') + '\r\n';
  }

  /* ---------- Recordatorios ---------- */
  const TITULO = 'Recordatorio: anotar en la app';
  const DETALLE = 'Abre la app y anota.';

  /* Primera vez que toca esa hora, desde ahora. */
  function proxima(hora, ahora) {
    const [h, m] = hora.split(':').map(Number);
    const d = new Date(ahora);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= ahora) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  /* Hora local sin zona: el calendario la toma como la del celular. */
  const sello = ts => L.fechaLocal(ts).replace(/-/g, '') + 'T' + L.horaLocal(ts).replace(':', '') + '00';

  function plegar(linea) {
    const bytes = t => new TextEncoder().encode(t).length;
    let out = '', actual = '';
    for (const c of linea) {
      if (bytes(actual + c) > 73) { out += actual + '\r\n '; actual = ''; }
      actual += c;
    }
    return out + actual;
  }

  function ics(horas, dias, ahora) {
    const escapar = t => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const utc = new Date(ahora).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const L2 = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vigia Dengue//ES', 'CALSCALE:GREGORIAN'];
    for (const h of horas.filter(horaValida)) {
      const ts = proxima(h, ahora);
      L2.push('BEGIN:VEVENT', `UID:${h.replace(':', '')}-${ahora}@vigia-dengue`, `DTSTAMP:${utc}`, `DTSTART:${sello(ts)}`, 'DURATION:PT15M',
        `RRULE:FREQ=DAILY;COUNT=${dias}`, `SUMMARY:${escapar(TITULO)}`, `DESCRIPTION:${escapar(DETALLE)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${escapar(TITULO)}`, 'END:VALARM', 'END:VEVENT');
    }
    L2.push('END:VCALENDAR');
    return L2.map(plegar).join('\r\n') + '\r\n';
  }

  function enlaceGoogle(hora, dias, ahora) {
    const ts = proxima(hora, ahora);
    const q = new URLSearchParams({ action: 'TEMPLATE', text: TITULO, details: DETALLE, dates: `${sello(ts)}/${sello(ts + 15 * 60000)}`, recur: `RRULE:FREQ=DAILY;COUNT=${dias}` });
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  }

  /* Un enlace demasiado largo no abre. Al recortar van primero las alarmas, lo
     último de cada dato y lo de hoy, y después lo más reciente. */
  function enlaceWhatsApp(estado, ahora, opciones) {
    const url = t => 'https://wa.me/?text=' + encodeURIComponent(t);
    /* Lo importante sale de todo lo anotado, aunque el mensaje se recorte. */
    opciones = { ...opciones, destacados: L.destacados(estado, ahora) };
    const completo = L.resumenTexto(estado, ahora, opciones);
    if (url(completo).length <= 6000) return { url: url(completo), recortado: false };
    const unidades = [];
    for (const k of ['registros', 'orina', 'lab', 'atenciones']) for (const x of estado[k] || []) unidades.push({ k, ts: x.ts, filas: [x] });
    /* Los líquidos se resumen por día: el día entra entero o no entra. */
    const dias = new Map();
    for (const x of L.porFecha(estado.liquidos)) {
      const d = L.fechaLocal(x.ts);
      if (!dias.has(d)) dias.set(d, { k: 'liquidos', ts: x.ts, filas: [] });
      const u = dias.get(d);
      u.ts = x.ts; u.filas.push(x);
    }
    unidades.push(...dias.values());
    unidades.sort((a, b) => b.ts - a.ts);
    const primeras = ['atenciones', 'registros', 'orina', 'liquidos', 'lab'].map(k => unidades.find(u => u.k === k)).filter(Boolean);
    const orden = [...primeras, ...unidades.filter(u => !primeras.includes(u))];
    const armar = n => {
      const parte = { ...estado, registros: [], orina: [], lab: [], liquidos: [], atenciones: [] };
      for (const u of orden.slice(0, n)) parte[u.k].push(...u.filas);
      const lineas = L.resumenTexto(parte, ahora, opciones).split('\n');
      lineas.splice(1, 0, '(Resumen recortado: faltan las anotaciones más antiguas.)');
      return url(lineas.join('\n'));
    };
    let desde = 0, hasta = orden.length;
    while (desde < hasta) {
      const medio = Math.ceil((desde + hasta) / 2);
      if (armar(medio).length <= 6000) desde = medio; else hasta = medio - 1;
    }
    let corto = armar(desde);
    if (corto.length > 6000) {
      /* Ni sin anotaciones entra: se cortan líneas desde abajo y se dice. */
      const lineas = L.resumenTexto({ ...estado, registros: [], orina: [], lab: [], liquidos: [], atenciones: [] }, ahora, opciones).split('\n');
      const nota = '(Resumen recortado: no entra todo. Pide la hoja en PDF.)';
      lineas.splice(1, 0, nota);
      while (lineas.length > 3 && url(lineas.join('\n')).length > 6000) lineas.pop();
      corto = url(lineas.join('\n'));
    }
    return { url: corto, recortado: true };
  }

  const api = { nuevoId, paciente, limpiarPaciente, limpiarLibro, limpiarRecordatorios, horaValida, copia, leerCopia, unir, csv, ics, enlaceGoogle, enlaceWhatsApp, proxima };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Datos = api;
})(typeof window !== 'undefined' ? window : globalThis);
