/* Pantallas de Vigía Dengue. Los datos quedan solo en este navegador. */
(function () {
  'use strict';
  const L = window.Logica;
  const CLAVE = 'vigia-dengue:v1';
  const CLAVE_BORRADOR = 'vigia-dengue:borrador';
  const app = document.getElementById('app');
  const capa = document.getElementById('capa');
  let guarda = true;

  function leer(clave) {
    try { return JSON.parse(localStorage.getItem(clave)); } catch (e) { guarda = false; return null; }
  }
  function escribir(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { guarda = false; }
  }

  let estado = leer(CLAVE);
  if (!estado || !estado.ficha || (estado.ejemplo && !estado.tocado)) estado = L.ejemplo(Date.now());
  let borrador = leer(CLAVE_BORRADOR) || {};
  let tipoRegistro = 'vitales';
  let control = null; // preguntas en curso
  let porConfirmar = null;

  const guardar = () => { estado.tocado = true; escribir(CLAVE, estado); };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fechaCorta = ts => { const [, m, d] = L.fechaLocal(ts).split('-'); return `${d}/${m}`; };
  const cuando = ts => (L.fechaLocal(ts) === L.fechaLocal(Date.now()) ? 'hoy' : fechaCorta(ts)) + ' ' + L.horaLocal(ts);
  const ultimo = (lista, filtro) => L.porFecha(lista).filter(filtro || (() => true)).pop();
  const boton = (accion, texto, clase, valor) =>
    `<button type="button" class="${clase || ''}" data-accion="${accion}"${valor != null ? ` data-valor="${esc(valor)}"` : ''}>${porConfirmar === accion + (valor || '') ? 'Toca otra vez para confirmar' : texto}</button>`;

  /* ---------- Hoy ---------- */
  function fila(nombre, valor, nota) {
    return `<div class="fila"><span>${nombre}</span><span class="valor">${valor || '<span class="falta">Falta</span>'}${nota ? `<small>${nota}</small>` : ''}</span></div>`;
  }

  function mini(puntos) {
    if (puntos.length < 2) return '';
    const min = Math.min(...puntos), max = Math.max(...puntos), r = max - min || 1;
    const p = puntos.map((v, i) => [2 + i * 66 / (puntos.length - 1), 22 - (v - min) / r * 18]);
    return `<svg viewBox="0 0 72 26" style="width:72px" aria-hidden="true"><polyline points="${p.join(' ')}" fill="none" stroke="#2a78d6" stroke-width="2"/><circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1]}" r="3" fill="#2a78d6"/></svg>`;
  }

  function vistaHoy() {
    const ahora = Date.now();
    const f = estado.ficha;
    const s = L.estadoHoy(estado, ahora);
    const dia = L.diaEnfermedad(f.inicio, ahora);
    const temp = ultimo(estado.registros, r => r.temp != null);
    const pa = ultimo(estado.registros, r => r.pas != null || r.pulso != null);
    const ori = ultimo(estado.orina);
    const flujo = ori && L.flujoUrinario(ori.ml, f.peso, ori.horas);
    const plaquetas = L.porFecha(estado.lab).filter(l => l.plt != null);
    const plt = plaquetas[plaquetas.length - 1];
    const riesgo = L.motivosRiesgo(f);
    const meds = L.medicamentosAEvitar(f.medicamentos);
    let h = `<h1>${dia >= 1 ? `Hoy, día ${dia}` : 'Hoy'}</h1>`;
    if (!(dia >= 1)) h += `<div class="tarjeta ambar"><p>Falta la fecha en que empezaron los síntomas.</p><a class="boton" href="#ficha">Completar la ficha</a></div>`;
    else if (dia > 10) h += `<p class="nota">La cartilla llega hasta el día 10. Coordina con tu médico.</p>`;
    h += `<div class="tarjeta ${s.nivel}" role="status"><p class="estado-titulo">${esc(s.titulo)}</p><p>${esc(s.detalle)}</p>
      <p><strong>${esc(L.lineaControl(s.control))}</strong></p>
      ${s.nivel === 'rojo' ? boton('ver-alarma', 'Ver qué hacer', 'peligro') : ''}</div>`;
    h += `<div class="columna">
      ${boton('empezar-control', 'Revisar signos de alarma', 'principal')}
      ${boton('ir-registrar', 'Registrar temperatura, orina o análisis')}
      ${boton('elegir-signo', 'Tengo un signo de alarma', 'peligro')}</div>`;
    h += `<div class="filas">
      ${fila('Temperatura', temp && `${temp.temp} °C`, temp && cuando(temp.ts))}
      ${fila('Flujo urinario', flujo != null ? `${flujo} mL/kg/h` : ori && `${ori.ml} mL`, ori && (flujo == null ? 'Falta el peso para calcular el flujo' : cuando(ori.ts)))}
      ${fila('Presión y pulso', pa && [pa.pas != null && `${pa.pas}/${pa.pad}`, pa.pulso != null && `${pa.pulso} lpm`].filter(Boolean).join(' · '), pa && cuando(pa.ts))}
      <div class="fila"><span>Plaquetas</span>${mini(plaquetas.map(p => p.plt))}<span class="valor">${plt ? plt.plt.toLocaleString('es-PE') : '<span class="falta">Falta</span>'}${plt ? `<small>/mm³ · ${cuando(plt.ts)}</small>` : ''}</span></div></div>`;
    if (riesgo.length) h += `<div class="tarjeta ambar"><h3>Conviene que te vea un médico</h3><p>Anotaste ${esc(riesgo.join(', '))}. Consulta aunque no tengas signos de alarma.</p><p class="nota">Pendiente de validación médica. Fuente: NTS 211 del Minsa y guía de la OPS.</p></div>`;
    if (meds.length) h += `<div class="tarjeta rojo"><h3>Revisa tus medicamentos hoy</h3><p>Anotaste ${esc(meds.join(', '))}. Tu cartilla dice evitarlo con dengue. Consulta hoy a tu médico.</p></div>`;
    h += `<details class="tarjeta"><summary>Cuidados en casa</summary><ul>
      <li>Toma líquidos según la indicación médica.</li><li>Haz reposo.</li><li>Paracetamol solo si tu médico lo indicó.</li>
      <li>Evita aspirina, ibuprofeno, naproxeno, diclofenaco, prednisona y dexametasona.</li><li>Acude a tus controles programados.</li></ul>
      <p class="nota">Si aparecen signos de alarma, acude de inmediato al hospital.</p></details>`;
    return h;
  }

  /* ---------- Registrar ---------- */
  const campo = (id, texto, extra) => `<label for="${id}">${texto}<input id="${id}" name="${id}" ${extra || 'inputmode="decimal" autocomplete="off"'}></label>`;
  const cuandoCampo = p => campo(p + '-cuando', 'Fecha y hora (vacío: ahora)', 'type="datetime-local"');
  const lista = (p, texto, opciones) => `<label for="${p}">${texto}<select id="${p}" name="${p}"><option value="">Sin dato</option>${opciones.map(o => `<option>${o}</option>`).join('')}</select></label>`;

  function vistaRegistrar() {
    let h = `<h1>Registrar</h1><div class="segmentos" role="group" aria-label="Qué registrar">
      ${[['vitales', 'Temperatura y presión'], ['orina', 'Orina'], ['lab', 'Análisis']].map(([v, t]) => `<button type="button" data-accion="tipo" data-valor="${v}" aria-pressed="${v === tipoRegistro}">${t}</button>`).join('')}</div>`;
    if (tipoRegistro === 'vitales') {
      h += `<form id="f-vitales" class="tarjeta" novalidate>
        <h3>¿Tienes fiebre ahora?</h3><div class="opciones">
          <label for="v-si"><input type="radio" id="v-si" name="v-fiebre" value="si">Sí</label>
          <label for="v-no"><input type="radio" id="v-no" name="v-fiebre" value="no">No</label></div>
        <div class="dos">${campo('v-temp', 'Temperatura (°C)')}${campo('v-pulso', 'Pulso (por minuto)')}</div>
        <div class="dos">${campo('v-llenado', 'Llenado capilar (s)')}<span></span></div>
        <div class="dos">${campo('v-pas', 'Presión alta (máxima)')}${campo('v-pad', 'Presión baja (mínima)')}</div>
        ${cuandoCampo('v')}<p class="error" role="alert"></p><button class="principal">Guardar</button></form>`;
    } else if (tipoRegistro === 'orina') {
      const ant = ultimo(estado.orina);
      const horas = ant ? Math.round((Date.now() - ant.ts) / 360000) / 10 : null;
      h += `<form id="f-orina" class="tarjeta" novalidate>
        <div class="dos">${campo('o-ml', 'Volumen (mL)')}${campo('o-horas', 'Horas desde la vez anterior')}</div>
        ${horas >= 0.25 && horas <= 24 ? `<p class="nota">La vez anterior fue ${cuando(ant.ts)}. ${boton('usar-horas', `Usar ${horas} h`, 'enlace', horas)}</p>` : ''}
        ${lista('o-color', 'Color', L.COLORES_ORINA)}${cuandoCampo('o')}
        <p class="nota">Con tu peso se calcula el flujo: mL ÷ (kg × horas).</p>
        <p class="error" role="alert"></p><button class="principal">Guardar</button></form>`;
    } else {
      const res = ['Positivo', 'Negativo', 'No hecho'];
      h += `<form id="f-lab" class="tarjeta" novalidate>
        <div class="dos">${campo('l-hto', 'Hematocrito (%)')}${campo('l-leu', 'Leucocitos (/mm³)')}</div>
        <div class="dos">${campo('l-plt', 'Plaquetas (/mm³)')}<span></span></div>
        <div class="dos">${campo('l-tgo', 'TGO (U/L)')}${campo('l-tgp', 'TGP (U/L)')}</div>
        <div class="dos">${lista('l-ns1', 'NS1', res)}${lista('l-igm', 'IgM', res)}</div>
        <div class="dos">${lista('l-pcr', 'PCR dengue', res)}${lista('l-lepto', '¿Leptospirosis?', ['Sin evaluar', 'Por evaluar', 'Descartada', 'Sí'])}</div>
        ${cuandoCampo('l')}<p class="error" role="alert"></p><button class="principal">Guardar</button></form>`;
    }
    return h;
  }

  /* ---------- Gráficos ---------- */
  function grafico(titulo, unidad, lista, clave, formato) {
    const f = estado.ficha;
    const todos = L.porFecha(lista).filter(x => x[clave] != null);
    const puntos = todos.map(x => {
      const d = L.diaEnfermedad(f.inicio, x.ts), t = new Date(x.ts);
      return { dia: d, x: d + (t.getHours() + t.getMinutes() / 60) / 24, v: x[clave], ts: x.ts };
    }).filter(p => p.dia >= 1 && p.dia <= 10);
    let h = `<div class="tarjeta"><h3>${titulo} (${unidad})</h3>`;
    if (!puntos.length) return h + `<p class="nota">${todos.length ? 'No hay datos entre el día 1 y el 10. Revisa la fecha de inicio en la ficha.' : 'Todavía no hay datos.'}</p></div>`;
    let min = Math.min(...puntos.map(p => p.v)), max = Math.max(...puntos.map(p => p.v));
    const margen = (max - min) * 0.15 || Math.max(1, max * 0.05);
    min -= margen; max += margen;
    const X = x => 46 + (x - 1) * 27.4, Y = v => 120 - (v - min) / (max - min) * 100;
    let g = `<svg viewBox="0 0 340 146" role="img" aria-label="${titulo} por día de enfermedad">`;
    for (let i = 0; i < 3; i++) {
      const v = min + margen / 2 + (max - min - margen) * i / 2;
      g += `<line x1="46" x2="320" y1="${Y(v)}" y2="${Y(v)}" stroke="#d8dee9"/><text x="40" y="${Y(v) + 4}" text-anchor="end">${formato(v)}</text>`;
    }
    for (let d = 1; d <= 10; d++) g += `<text x="${X(d + 0.5)}" y="142" text-anchor="middle">D${d}</text>`;
    g += `<polyline points="${puntos.map(p => X(p.x) + ',' + Y(p.v)).join(' ')}" fill="none" stroke="#2a78d6" stroke-width="2"/>`;
    for (const p of puntos) {
      const txt = `D${p.dia}, ${cuando(p.ts)}: ${p.v.toLocaleString('es-PE')} ${unidad}`;
      g += `<circle cx="${X(p.x)}" cy="${Y(p.v)}" r="4" fill="#2a78d6" stroke="#fff" stroke-width="2"/><circle class="toque" cx="${X(p.x)}" cy="${Y(p.v)}" r="13" tabindex="0" data-accion="punto" data-valor="${esc(txt)}"><title>${esc(txt)}</title></circle>`;
    }
    const u = puntos[puntos.length - 1];
    const baja = puntos.length > 1 && puntos[puntos.length - 2].v > u.v && Y(u.v) < 112;
    g += `<text class="punto-valor" x="${X(u.x)}" y="${Y(u.v) + (baja ? 18 : -10)}" text-anchor="middle">${u.v.toLocaleString('es-PE')}</text></svg>`;
    return h + g + `<p class="nota lectura" aria-live="polite">Toca un punto para ver el dato.</p></div>`;
  }

  function vistaGraficos() {
    return `<h1>Gráficos</h1>
      ${grafico('Temperatura', '°C', estado.registros, 'temp', v => v.toFixed(1))}
      ${grafico('Plaquetas', '/mm³', estado.lab, 'plt', v => Math.round(v / 1000) + ' mil')}
      ${grafico('Hematocrito', '%', estado.lab, 'hto', v => v.toFixed(0))}
      <p class="nota">Los gráficos solo muestran lo anotado. No indican si un valor es normal. La tabla por días está en Médico.</p>`;
  }

  /* ---------- Médico ---------- */
  function tablaCartilla() {
    const f = estado.ficha;
    const porDia = l => Array.from({ length: 10 }, (_, i) => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === i + 1));
    const R = porDia(estado.registros), O = porDia(estado.orina), Lb = porDia(estado.lab), A = porDia(estado.alarmas);
    const clase = d => ({ Febril: 'febril', 'Crítica': 'critica', 'Recuperación': 'recuperacion' }[L.faseCartilla(d)] || '');
    const fila = (nombre, datos, fn) => `<tr><td>${nombre}</td>${datos.map(dia => `<td>${dia.map(fn).filter(v => v !== '' && v != null && v !== false).map(esc).join('<br>')}</td>`).join('')}</tr>`;
    const val = (k, sufijo) => x => x[k] != null && x[k] !== '' ? `${x[k]}${sufijo || ''}` : '';
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? new Date(f.inicio + 'T12:00') : null;
    return `<div class="desliza" tabindex="0" aria-label="Cartilla por días"><table><tr><th>Día</th>${R.map((_, i) => `<th class="${clase(i + 1)}">D${i + 1}<br>${L.faseCartilla(i + 1) || '&nbsp;'}</th>`).join('')}</tr>
      <tr><td>Fecha</td>${R.map((_, i) => `<td>${inicio ? fechaCorta(inicio.getTime() + i * 86400000) : ''}</td>`).join('')}</tr>
      ${fila('Fiebre', R, x => x.fiebre ? `${x.fiebre === 'si' ? 'Sí' : 'No'} ${L.horaLocal(x.ts)}` : '')}
      ${fila('Temperatura', R, val('temp', ' °C'))}
      ${fila('Pulso', R, val('pulso'))}
      ${fila('Llenado capilar', R, val('llenado', ' s'))}
      ${fila('Presión', R, x => x.pas != null ? `${x.pas}/${x.pad}` : '')}
      ${fila('Orina (mL)', O, x => `${x.ml} en ${x.horas} h`)}
      ${fila('Flujo (mL/kg/h)', O, x => L.flujoUrinario(x.ml, f.peso, x.horas))}
      ${fila('Color', O, val('color'))}
      ${fila('Signo de alarma', A, x => L.nombreSigno(x.signo))}
      ${fila('Hematocrito (%)', Lb, val('hto'))}${fila('Leucocitos', Lb, val('leu'))}${fila('Plaquetas', Lb, val('plt'))}
      ${fila('TGO / TGP', Lb, x => x.tgo != null || x.tgp != null ? `${x.tgo ?? '?'} / ${x.tgp ?? '?'}` : '')}
      ${fila('NS1', Lb, val('ns1'))}${fila('IgM', Lb, val('igm'))}${fila('PCR', Lb, val('pcr'))}${fila('Leptospirosis', Lb, val('lepto'))}
      </table></div>`;
  }

  function vistaMedico() {
    const items = [
      ...estado.alarmas.map(a => ({ ...a, l: 'alarmas', t: `Alarma: ${L.nombreSigno(a.signo)}` })),
      ...estado.controles.map(c => {
        const r = L.SIGNOS.map(s => c.respuestas[s.id]);
        const t = r.includes('si') ? 'con un Sí' : r.includes('nose') ? 'con dudas' : r.filter(v => v === 'no').length === 8 ? 'No a los 8 signos' : 'incompleto';
        return { ...c, l: 'controles', t: `Preguntas de alarma: ${t}` };
      }),
      ...estado.registros.map(r => ({ ...r, l: 'registros', t: [r.fiebre && (r.fiebre === 'si' ? 'con fiebre' : 'sin fiebre'), r.temp != null && `${r.temp} °C`, r.pulso != null && `pulso ${r.pulso}`, r.llenado != null && `llenado ${r.llenado} s`, r.pas != null && `PA ${r.pas}/${r.pad}`].filter(Boolean).join(', ') })),
      ...estado.orina.map(o => ({ ...o, l: 'orina', t: `Orina ${o.ml} mL en ${o.horas} h` })),
      ...estado.lab.map(l => ({ ...l, l: 'lab', t: 'Análisis: ' + [l.plt != null && `plaquetas ${l.plt}`, l.hto != null && `Hto ${l.hto}%`, l.ns1 && `NS1 ${l.ns1}`].filter(Boolean).join(', ') }))
    ].sort((a, b) => b.ts - a.ts);
    return `<h1>Para el médico</h1>
      ${estado.ejemplo ? '<p class="falta">Son datos de ejemplo.</p>' : ''}
      ${boton('copiar', 'Copiar resumen', 'principal')}
      <p class="nota" id="copiado" aria-live="polite"></p><textarea id="resumen-texto" rows="10" readonly hidden aria-label="Resumen"></textarea>
      <h2>Cartilla</h2>${tablaCartilla()}
      <h2>Por confirmar con un médico</h2>
      <div class="tarjeta"><h3>Flujo urinario de referencia</h3><p>La cartilla usa 1 a 1,5 mL/kg/h en adultos. La NTS 211 del Minsa usa 0,5 a 1. La app muestra el número sin calificarlo.</p>
      <h3>Signos que la norma suma y la cartilla no trae</h3><ul><li>Acumulación de líquidos</li><li>Hígado agrandado</li><li>Hematocrito que sube</li></ul></div>
      <h2>Todo lo anotado</h2><div class="tarjeta">${items.length ? items.map(x => `<div class="lista-datos"><span><strong>${cuando(x.ts)}</strong> ${esc(x.t)}</span>${boton('borrar', 'Borrar', 'enlace', x.l + ':' + x.id)}</div>`).join('') : '<p class="nota">Nada todavía.</p>'}</div>`;
  }

  /* ---------- Ficha ---------- */
  function vistaFicha() {
    const f = estado.ficha;
    const t = (id, texto, valor, extra) => campo(id, texto, `value="${esc(valor)}" ${extra || 'autocomplete="off"'}`);
    const c = (id, texto, si) => `<label class="casilla" for="${id}"><input type="checkbox" id="${id}" name="${id}"${si ? ' checked' : ''}>${texto}</label>`;
    return `<h1>Ficha</h1><form id="f-ficha" class="tarjeta" novalidate>
      ${t('p-nombre', 'Nombre', f.nombre)}
      <div class="dos">${t('p-edad', 'Edad (años)', f.edad, 'inputmode="numeric"')}${t('p-telefono', 'Teléfono', f.telefono, 'type="tel"')}</div>
      <div class="dos">${t('p-peso', 'Peso actual (kg)', f.peso, 'inputmode="decimal"')}${t('p-talla', 'Talla (m)', f.talla, 'inputmode="decimal"')}</div>
      ${t('p-inicio', '¿Qué día empezaron los síntomas?', f.inicio, `type="date" max="${L.fechaLocal(Date.now())}"`)}
      <h3>Antecedentes</h3>${c('p-dm', 'Diabetes', f.dm)}${c('p-hta', 'Hipertensión', f.hta)}${c('p-gestante', 'Gestante', f.gestante)}
      ${t('p-otro', 'Otro', f.otro)}
      <label for="p-medicamentos">Medicamentos que tomas<textarea id="p-medicamentos" name="p-medicamentos" rows="2">${esc(f.medicamentos)}</textarea></label>
      <p class="error" role="alert"></p><button class="principal">Guardar ficha</button></form>
      <div class="columna">${boton('blanco', 'Borrar todo y empezar en blanco', 'peligro')}${boton('ejemplo', 'Volver a los datos de ejemplo')}</div>
      <p class="nota">Tus datos se guardan solo en este navegador. Nada se envía a ningún servidor.</p>`;
  }

  /* ---------- Pantallas completas ---------- */
  function abrir(clase, html) {
    capa.className = clase;
    capa.innerHTML = `<div class="pantalla">${html}</div>`;
    capa.hidden = false;
    app.inert = true;
    capa.scrollTop = 0;
    const h = capa.querySelector('h1');
    if (h) { h.tabIndex = -1; h.focus(); }
  }
  function cerrar() { capa.hidden = true; capa.innerHTML = ''; app.inert = false; control = null; porConfirmar = null; pantallaActual = null; pintar(); }
  let pantallaActual = null;

  function pintarPregunta() {
    const i = control.paso, s = L.SIGNOS[i], n = L.SIGNOS.length;
    pantallaActual = pintarPregunta;
    abrir('preguntas', `<div class="columna"><p class="nota">Revisión de signos · pregunta ${i + 1} de ${n}</p><div class="avance"><div style="width:${(i + 1) / n * 100}%"></div></div></div>
      <div class="columna"><h1>${s.pregunta}</h1><p class="nota">${s.nombre}. ${s.ayuda || ''}</p></div>
      <div class="columna">${boton('responder', 'Sí', 'si', 'si')}${boton('responder', 'No', 'no', 'no')}${boton('responder', 'No estoy seguro', 'nose', 'nose')}
      ${i ? boton('anterior', 'Volver a la pregunta anterior', 'enlace') : ''}${boton('salir', 'Salir sin guardar', 'enlace')}
      <p class="nota">Con un solo Sí, la app te indica ir al hospital sin esperar al final.</p></div>`);
  }

  const llamar = `<a class="boton principal" href="tel:106">Llamar al SAMU 106</a><p class="nota">Si el botón no llama, marca 106 en tu teléfono. Es gratuito.</p>`;

  function pantallaAlarma() {
    const a = L.porFecha(estado.alarmas);
    if (!a.length) return cerrar();
    pantallaActual = pantallaAlarma;
    abrir('alarma', `<h1>Acude ahora al hospital</h1><p>Anotaste un signo de alarma. No esperes al próximo control.</p>
      <div class="tarjeta">${a.map(x => `<p><span class="nota">Signo anotado ${cuando(x.ts)}</span><br><strong>${L.nombreSigno(x.signo)}</strong></p>`).join('')}</div>
      <div class="columna">${llamar}${boton('ver-resumen', 'Mostrar resumen al médico')}${boton('error-alarma', 'Lo marqué por error')}${boton('salir', 'Cerrar', 'enlace')}</div>
      <p class="nota">La app registra y avisa. No diagnostica ni reemplaza al médico.</p>`);
  }

  function pantallaFin(c) {
    const estadoC = L.estadoControl(estado, Date.now());
    if (estadoC.tipo === 'dudas') {
      abrir('alarma', `<h1>Si tienes dudas, no esperes</h1><p>No estás seguro sobre: ${estadoC.dudas.join(', ').toLowerCase()}.</p><p>Llama a tu médico ahora o acude al hospital.</p>
        <div class="columna">${llamar}${boton('ver-resumen', 'Mostrar resumen al médico')}${boton('salir', 'Cerrar', 'enlace')}</div>
        <p class="nota">Pendiente de validación médica.</p>`);
    } else {
      abrir('', `<h1>Anotado</h1><p>A las ${L.horaLocal(c.ts)} respondiste No a los 8 signos de alarma de la cartilla.</p><p>Si aparece alguno, anótalo aquí y acude al hospital.</p>${boton('salir', 'Volver', 'principal')}`);
    }
    pantallaActual = null;
  }

  function pantallaElegir() {
    pantallaActual = pantallaElegir;
    abrir('', `<h1>¿Qué signo tienes?</h1><div class="columna">${L.SIGNOS.map(s => boton('signo', s.nombre, 'peligro', s.id)).join('')}</div>
      <p>¿Es otra cosa y te preocupa? Consulta a tu médico o acude al hospital.</p>${boton('salir', 'Cancelar', 'enlace')}`);
  }

  /* ---------- Navegación ---------- */
  const VISTAS = { hoy: vistaHoy, registrar: vistaRegistrar, graficos: vistaGraficos, medico: vistaMedico, ficha: vistaFicha };
  const vistaActual = () => VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';

  function pintar() {
    const v = vistaActual();
    app.innerHTML = `<div class="marca"><span>Vigía Dengue</span></div>
      <div class="aviso-prototipo"><span>Prototipo. No usar con pacientes reales.${estado.ejemplo ? ' <strong>Datos de ejemplo.</strong>' : ''}</span>${estado.ejemplo ? boton('blanco', 'Empezar en blanco', 'enlace') : ''}</div>
      ${guarda ? '' : '<p class="error">Este navegador no está guardando los datos.</p>'}
      ${VISTAS[v]()}
      <nav aria-label="Secciones">${[['hoy', 'Hoy'], ['graficos', 'Gráficos'], ['medico', 'Médico'], ['ficha', 'Ficha']].map(([k, t]) => `<a href="#${k}"${k === v || (k === 'hoy' && v === 'registrar') ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
    ponerBorrador();
    const tabla = app.querySelector('.desliza');
    const dia = L.diaEnfermedad(estado.ficha.inicio, Date.now());
    if (tabla && dia > 2) {
      const celdas = tabla.querySelectorAll('tr:first-child > *');
      const col = celdas[Math.min(dia, 10) - 1];
      if (col) tabla.scrollLeft = col.offsetLeft - celdas[0].offsetWidth;
    }
  }

  /* Lo escrito y aún no guardado sobrevive a una recarga. */
  function ponerBorrador() {
    app.querySelectorAll('form').forEach(form => {
      const d = borrador[form.id];
      if (!d) return;
      Object.entries(d).forEach(([nombre, valor]) => {
        const campos = form.querySelectorAll(`[name="${nombre}"]`);
        campos.forEach(c => {
          if (c.type === 'radio') c.checked = c.value === valor;
          else if (c.type === 'checkbox') c.checked = valor;
          else c.value = valor;
        });
      });
    });
  }
  app.addEventListener('input', e => {
    const form = e.target.form;
    if (!form) return;
    (borrador[form.id] = borrador[form.id] || {})[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    escribir(CLAVE_BORRADOR, borrador);
  });
  const limpiarBorrador = id => { if (id) delete borrador[id]; else borrador = {}; escribir(CLAVE_BORRADOR, borrador); };

  /* ---------- Guardar formularios ---------- */
  function leerNumero(form, nombre, texto, min, max, entero) {
    const n = L.numero(form.elements[nombre].value, entero);
    if (n === null) return null;
    if (Number.isNaN(n) || n < min || n > max) throw new Error(`Revisa ${texto}: escribe un número entre ${min} y ${max}.`);
    return n;
  }
  function momento(form, prefijo) {
    const v = form.elements[prefijo + '-cuando'].value;
    if (!v) return Date.now();
    const ts = new Date(v).getTime();
    if (!(ts <= Date.now() + 60000)) throw new Error('La fecha no puede ser futura.');
    return ts;
  }
  const soloConDatos = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== ''));

  const FORMULARIOS = {
    'f-vitales'(f) {
      const r = soloConDatos({
        fiebre: f.elements['v-fiebre'].value,
        temp: leerNumero(f, 'v-temp', 'la temperatura', 30, 45),
        pulso: leerNumero(f, 'v-pulso', 'el pulso', 20, 250, true),
        llenado: leerNumero(f, 'v-llenado', 'el llenado capilar', 0, 15),
        pas: leerNumero(f, 'v-pas', 'la presión máxima', 40, 260, true),
        pad: leerNumero(f, 'v-pad', 'la presión mínima', 20, 180, true)
      });
      if (!Object.keys(r).length) throw new Error('Anota al menos un dato.');
      if ((r.pas == null) !== (r.pad == null)) throw new Error('Anota los dos números de la presión.');
      if (r.pas != null && r.pas <= r.pad) throw new Error('La presión máxima debe ser mayor que la mínima.');
      estado.registros.push({ id: nuevoId(), ts: momento(f, 'v'), ...r });
    },
    'f-orina'(f) {
      const ml = leerNumero(f, 'o-ml', 'el volumen', 0, 3000, true);
      const horas = leerNumero(f, 'o-horas', 'las horas', 0.25, 24);
      if (ml === null || horas === null) throw new Error('Anota el volumen y las horas.');
      estado.orina.push({ id: nuevoId(), ts: momento(f, 'o'), ml, horas, color: f.elements['o-color'].value });
    },
    'f-lab'(f) {
      const r = soloConDatos({
        hto: leerNumero(f, 'l-hto', 'el hematocrito', 10, 75),
        leu: leerNumero(f, 'l-leu', 'los leucocitos', 100, 200000, true),
        plt: leerNumero(f, 'l-plt', 'las plaquetas', 1000, 1500000, true),
        tgo: leerNumero(f, 'l-tgo', 'la TGO', 1, 20000, true),
        tgp: leerNumero(f, 'l-tgp', 'la TGP', 1, 20000, true),
        ns1: f.elements['l-ns1'].value, igm: f.elements['l-igm'].value, pcr: f.elements['l-pcr'].value, lepto: f.elements['l-lepto'].value
      });
      if (!Object.keys(r).length) throw new Error('Anota al menos un resultado.');
      estado.lab.push({ id: nuevoId(), ts: momento(f, 'l'), ...r });
    },
    'f-ficha'(f) {
      const v = n => f.elements[n].value.trim();
      let talla = L.numero(v('p-talla'));
      if (talla > 3) talla = talla / 100;
      if (talla !== null && !(talla >= 0.3 && talla <= 2.5)) throw new Error('Revisa la talla: en metros, por ejemplo 1.65.');
      const inicio = v('p-inicio');
      if (inicio && inicio > L.fechaLocal(Date.now())) throw new Error('El inicio de síntomas no puede ser futuro.');
      estado.ficha = {
        nombre: v('p-nombre'), telefono: v('p-telefono'), inicio, talla,
        edad: leerNumero(f, 'p-edad', 'la edad', 0, 120, true),
        peso: leerNumero(f, 'p-peso', 'el peso', 1, 300),
        dm: f.elements['p-dm'].checked, hta: f.elements['p-hta'].checked, gestante: f.elements['p-gestante'].checked,
        otro: v('p-otro'), medicamentos: v('p-medicamentos')
      };
    }
  };

  app.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    try { FORMULARIOS[form.id](form); } catch (err) {
      form.querySelector('.error').textContent = err.message;
      return;
    }
    limpiarBorrador(form.id);
    guardar();
    if (location.hash === '#hoy') pintar(); else location.hash = 'hoy';
  });

  /* ---------- Acciones ---------- */
  function confirmar(clave, repintar) {
    if (porConfirmar === clave) { porConfirmar = null; return true; }
    porConfirmar = clave;
    repintar();
    return false;
  }

  const ACCIONES = {
    'empezar-control'() { control = { paso: 0, respuestas: {} }; pintarPregunta(); },
    responder(v) {
      const s = L.SIGNOS[control.paso];
      control.respuestas[s.id] = v;
      const ts = Date.now();
      if (v === 'si') {
        estado.controles.push({ id: nuevoId(), ts, respuestas: control.respuestas });
        estado.alarmas.push({ id: nuevoId(), ts, signo: s.id });
        control = null; guardar(); pantallaAlarma();
      } else if (control.paso < L.SIGNOS.length - 1) { control.paso++; pintarPregunta(); }
      else {
        const c = { id: nuevoId(), ts, respuestas: control.respuestas };
        estado.controles.push(c); control = null; guardar(); pantallaFin(c);
      }
    },
    anterior() { control.paso--; pintarPregunta(); },
    salir() { cerrar(); },
    'elegir-signo'() { pantallaElegir(); },
    signo(v) { estado.alarmas.push({ id: nuevoId(), ts: Date.now(), signo: v }); guardar(); pantallaAlarma(); },
    'ver-alarma'() { pantallaAlarma(); },
    'error-alarma'() {
      if (!confirmar('error-alarma', pantallaAlarma)) return;
      const a = L.porFecha(estado.alarmas).pop();
      estado.alarmas = estado.alarmas.filter(x => x !== a);
      /* Las preguntas que dieron ese Sí tampoco cuentan. */
      estado.controles = estado.controles.filter(c => c.ts !== a.ts);
      guardar(); pantallaAlarma();
    },
    'ver-resumen'() { cerrar(); location.hash = 'medico'; },
    'ir-registrar'() { location.hash = 'registrar'; },
    tipo(v) { tipoRegistro = v; pintar(); },
    'usar-horas'(v) {
      const c = document.getElementById('o-horas');
      c.value = v; c.dispatchEvent(new Event('input', { bubbles: true }));
    },
    punto(v, el) { el.closest('.tarjeta').querySelector('.lectura').textContent = v; },
    borrar(v) {
      if (!confirmar('borrar' + v, pintarEnSitio)) return;
      const [l, id] = v.split(':');
      estado[l] = estado[l].filter(x => x.id !== id);
      guardar(); pintarEnSitio();
    },
    blanco() {
      if (estado.tocado && !confirmar('blanco', pintarEnSitio)) return;
      estado = L.vacio(); limpiarBorrador(); guardar();
      if (location.hash === '#ficha') pintar(); else location.hash = 'ficha';
    },
    ejemplo() {
      if (estado.tocado && !confirmar('ejemplo', pintarEnSitio)) return;
      estado = L.ejemplo(Date.now()); limpiarBorrador(); escribir(CLAVE, estado);
      location.hash = 'hoy';
    },
    async copiar() {
      const texto = L.resumenTexto(estado, Date.now());
      const aviso = document.getElementById('copiado');
      try { await navigator.clipboard.writeText(texto); aviso.textContent = 'Resumen copiado. Pégalo en un mensaje para tu médico.'; }
      catch (e) {
        const caja = document.getElementById('resumen-texto');
        caja.value = texto; caja.hidden = false; caja.select();
        aviso.textContent = 'No se pudo copiar solo. Mantén presionado el texto y cópialo.';
      }
    }
  };

  function pintarEnSitio() { const y = window.scrollY; pintar(); window.scrollTo(0, y); }

  function alTocar(e) {
    const el = e.target.closest('[data-accion]');
    if (!el) return;
    const accion = el.dataset.accion, valor = el.dataset.valor;
    if (porConfirmar && porConfirmar !== accion + (valor || '')) porConfirmar = null;
    ACCIONES[accion](valor, el);
  }
  document.addEventListener('click', alTocar);
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('toque')) { e.preventDefault(); alTocar(e); }
  });
  window.addEventListener('hashchange', () => { porConfirmar = null; if (!capa.hidden) cerrar(); else pintar(); window.scrollTo(0, 0); });
  /* Al volver a la app otro día, la pantalla Hoy se actualiza. */
  document.addEventListener('visibilitychange', () => { if (!document.hidden && capa.hidden && vistaActual() === 'hoy') pintar(); });

  pintar();
})();
