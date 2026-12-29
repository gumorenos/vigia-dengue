/* Pantallas de Vigía Dengue. Los datos quedan solo en este navegador. */
(function () {
  'use strict';
  const L = window.Logica;
  const D = window.Datos;
  const CLAVE = 'vigia-dengue:v2';
  const CLAVE_ANTERIOR = 'vigia-dengue:v1';
  const CLAVE_BORRADOR = 'vigia-dengue:borrador';
  const CLAVE_COPIA = 'vigia-dengue:ultima-copia';
  const app = document.getElementById('app');
  const capa = document.getElementById('capa');
  const hoja = document.getElementById('impresion');
  let guarda = true;
  let danado = false;

  function leer(clave) {
    let crudo = null;
    try { crudo = localStorage.getItem(clave); return JSON.parse(crudo); } catch (e) {
      /* Lo que no se puede leer se aparta, para no escribir encima. */
      if (crudo) { danado = true; try { localStorage.setItem(clave + ':danado', crudo); } catch (e2) { guarda = false; } }
      else guarda = false;
      return null;
    }
  }
  function escribir(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { guarda = false; }
  }

  /* El ejemplo sin tocar se rehace para que siempre caiga en el día de hoy. */
  const casoEjemplo = id => D.limpiarPaciente({ ...L.ejemplo(Date.now()), id: id || D.nuevoId() });
  function cargarLibro() {
    const l = D.limpiarLibro(leer(CLAVE) || leer(CLAVE_ANTERIOR));
    l.pacientes = l.pacientes.map(p => p.ejemplo && !p.tocado ? casoEjemplo(p.id) : p);
    return l;
  }

  let libro = cargarLibro();
  let estado = null; // paciente que se está viendo
  const elegirActivo = () => {
    estado = libro.pacientes.find(p => p.id === libro.activo) || libro.pacientes[0] || null;
    libro.activo = estado ? estado.id : null;
  };
  elegirActivo();
  let borrador = leer(CLAVE_BORRADOR) || {};
  let tipoRegistro = 'vitales';
  let control = null; // preguntas en curso
  let porConfirmar = null;
  let avisoMas = '';
  let pedidoInstalar = null;
  let sinInternet = false;

  const guardarLibro = () => escribir(CLAVE, libro);
  let pidioDurar = false;
  const guardar = () => {
    if (estado) estado.tocado = true;
    guardarLibro();
    /* Pide al navegador que no borre los datos si le falta espacio. */
    if (!pidioDurar && estado && !estado.ejemplo && navigator.storage && navigator.storage.persist) { pidioDurar = true; navigator.storage.persist().catch(() => {}); }
  };
  const nuevoId = D.nuevoId;
  const nombreDe = p => p.ficha.nombre || `Paciente ${libro.pacientes.indexOf(p) + 1}`;
  const miles = n => n.toLocaleString('es-PE');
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
    const sf = L.sinFiebre(estado, ahora);
    const orina = L.orinaPendiente(estado, ahora);
    const liq = L.liquidosDelDia(estado, ahora);
    let h = libro.pacientes.filter(p => p !== estado && p.alarmas.length).map(p =>
      `<div class="tarjeta rojo"><p class="estado-titulo">${esc(nombreDe(p))} tiene un signo de alarma anotado</p>${boton('activar', 'Ver ahora', 'peligro', p.id)}</div>`).join('');
    h += `<h1>${dia >= 1 ? `Hoy, día ${dia}` : 'Hoy'}</h1>`;
    if (!(dia >= 1)) h += `<div class="tarjeta ambar"><p>Falta la fecha en que empezaron los síntomas.</p><a class="boton" href="#ficha">Completar la ficha</a></div>`;
    else if (dia > 10) h += `<p class="nota">La cartilla llega hasta el día 10. Coordina con tu médico.</p>`;
    h += `<div class="tarjeta ${s.nivel}" role="status"><p class="estado-titulo">${esc(s.titulo)}</p><p>${esc(s.detalle)}</p>
      <p><strong>${esc(L.lineaControl(s.control))}</strong></p>
      ${s.nivel === 'rojo' ? boton('ver-alarma', 'Ver qué hacer', 'peligro') : ''}</div>`;
    h += `<div class="columna">
      ${boton('empezar-control', 'Revisar signos de alarma', 'principal')}
      ${boton('ir-registrar', 'Registrar temperatura, orina o análisis')}
      ${boton('elegir-signo', 'Tengo un signo de alarma', 'peligro')}</div>`;
    if (sf && s.control.tipo !== 'alarma') h += `<div class="tarjeta ${sf.tipo === 'cumplido' ? 'neutro' : 'ambar'}"><h3>Seguimiento sin fiebre</h3><p>${esc(L.lineaSinFiebre(sf))}</p>
      ${sf.tipo === 'en_curso' ? `<div class="barra" aria-hidden="true"><div style="width:${Math.min(100, sf.horas / 48 * 100)}%"></div></div>` : ''}<p class="nota">Pendiente de validación médica.</p></div>`;
    if (orina) h += `<div class="tarjeta ambar"><h3>Van ${orina.horas} h desde la última orina anotada</h3><p>Si orinaste, anótalo. Si no has orinado en más de 6 horas, consulta a tu médico o acude al hospital.</p>
      ${boton('anotar-orina', 'Anotar orina')}<p class="nota">Pendiente de validación médica. Fuente: NTS 211 del Minsa.</p></div>`;
    h += `<div class="tarjeta"><h3>Líquidos de hoy</h3>
      <p class="cifra">${miles(liq.total)} mL${liq.meta ? ` <span>de ${miles(liq.meta)} mL</span>` : ''}</p>
      ${liq.meta ? `<div class="barra" aria-hidden="true"><div style="width:${Math.min(100, liq.total / liq.meta * 100)}%"></div></div>
        <p class="nota">${liq.cumplida ? 'Llegaste a la meta que indicó tu médico.' : 'Meta que indicó tu médico, anotada en la ficha.'}</p>` : '<p class="nota">Si tu médico te dio una meta al día, anótala en la ficha.</p>'}
      <div class="dos">${boton('vaso', '+ 1 vaso<small>200 mL</small>', 'apilado', 200)}${boton('vaso', '+ ½ vaso<small>100 mL</small>', 'apilado', 100)}</div>
      ${boton('anotar-liquido', 'Otra cantidad o corregir', 'enlace')}</div>`;
    h += `<div class="filas">
      ${fila('Temperatura', temp && `${temp.temp} °C`, temp && cuando(temp.ts))}
      ${fila('Flujo urinario', flujo != null ? `${flujo} mL/kg/h` : ori && (ori.ml == null ? 'Sin medir' : `${ori.ml} mL`), ori && (flujo == null && ori.ml != null && ori.horas && !f.peso ? 'Falta el peso para calcular el flujo' : cuando(ori.ts)))}
      ${fila('Presión y pulso', pa && [pa.pas != null && `${pa.pas}/${pa.pad}`, pa.pulso != null && `${pa.pulso} lpm`].filter(Boolean).join(' · '), pa && cuando(pa.ts))}
      <div class="fila"><span>Plaquetas</span>${mini(plaquetas.map(p => p.plt))}<span class="valor">${plt ? plt.plt.toLocaleString('es-PE') : '<span class="falta">Falta</span>'}${plt ? `<small>/mm³ · ${cuando(plt.ts)}</small>` : ''}</span></div></div>`;
    if (riesgo.length) h += `<div class="tarjeta ambar"><h3>Conviene que te vea un médico</h3><p>Anotaste ${esc(riesgo.join(', '))}. Consulta aunque no tengas signos de alarma.</p><p class="nota">Pendiente de validación médica. Fuente: NTS 211 del Minsa y guía de la OPS.</p></div>`;
    if (meds.length) h += `<div class="tarjeta rojo"><h3>Revisa tus medicamentos hoy</h3><p>Anotaste ${esc(meds.join(', '))}. Tu cartilla dice evitarlo con dengue. Consulta hoy a tu médico.</p></div>`;
    if (L.mencionaMetamizol(f.medicamentos)) h += `<div class="tarjeta rojo"><h3>Consulta antes de tomar metamizol</h3><p>Anotaste metamizol (dipirona). Con dengue, el inyectable está contraindicado y las pastillas solo se toman con evaluación médica.</p><p class="nota">Pendiente de validación médica. Fuente: NTS 211 del Minsa.</p></div>`;
    h += `<details class="tarjeta"><summary>Cuidados en casa</summary><ul>
      <li>Toma líquidos según la indicación médica.</li><li>Haz reposo.</li><li>Paracetamol solo si tu médico lo indicó.</li>
      <li>Evita aspirina, ibuprofeno, naproxeno, diclofenaco, prednisona y dexametasona.</li><li>No tomes metamizol (dipirona) sin que te evalúe un médico.</li><li>Orina al menos cada 6 horas; si no, consulta.</li><li>Acude a tus controles programados.</li></ul>
      <p class="nota">Si aparecen signos de alarma, acude de inmediato al hospital.</p></details>`;
    return h;
  }

  /* ---------- Registrar ---------- */
  const campo = (id, texto, extra) => `<label for="${id}">${texto}<input id="${id}" name="${id}" ${extra || 'inputmode="decimal" autocomplete="off"'}></label>`;
  const cuandoCampo = p => campo(p + '-cuando', 'Fecha y hora (vacío: ahora)', 'type="datetime-local"');
  const lista = (p, texto, opciones) => `<label for="${p}">${texto}<select id="${p}" name="${p}"><option value="">Sin dato</option>${opciones.map(o => `<option>${o}</option>`).join('')}</select></label>`;

  function vistaRegistrar() {
    let h = `<h1>Registrar</h1><div class="segmentos" role="group" aria-label="Qué registrar">
      ${[['vitales', 'Temperatura'], ['orina', 'Orina'], ['liq', 'Líquidos'], ['lab', 'Análisis']].map(([v, t]) => `<button type="button" data-accion="tipo" data-valor="${v}" aria-pressed="${v === tipoRegistro}">${t}</button>`).join('')}</div>`;
    if (tipoRegistro === 'vitales') {
      h += `<form id="f-vitales" data-paciente="${estado.id}" class="tarjeta" novalidate>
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
      h += `<form id="f-orina" data-paciente="${estado.id}" class="tarjeta" novalidate>
        <label class="casilla" for="o-sinmedir"><input type="checkbox" id="o-sinmedir" name="o-sinmedir">Orinó, pero no medí cuánto</label>
        <div class="dos">${campo('o-ml', 'Volumen (mL)')}${campo('o-horas', 'Horas desde la vez anterior')}</div>
        ${horas >= 0.25 && horas <= 24 ? `<p class="nota">La vez anterior fue ${cuando(ant.ts)}. ${boton('usar-horas', `Usar ${horas} h`, 'enlace', horas)}</p>` : ''}
        ${lista('o-color', 'Color', L.COLORES_ORINA)}${cuandoCampo('o')}
        <p class="nota">Con tu peso se calcula el flujo: mL ÷ (kg × horas).</p>
        <p class="error" role="alert"></p><button class="principal">Guardar</button></form>`;
    } else if (tipoRegistro === 'liq') {
      const hoy = L.porFecha(estado.liquidos).filter(x => L.fechaLocal(x.ts) === L.fechaLocal(Date.now())).reverse();
      h += `<form id="f-liq" data-paciente="${estado.id}" class="tarjeta" novalidate>
        ${campo('q-ml', 'Cantidad (mL)')}${cuandoCampo('q')}<p class="nota">Un vaso son unos 200 mL.</p>
        <p class="error" role="alert"></p><button class="principal">Guardar</button></form>
        <div class="tarjeta"><h3>Anotado hoy: ${miles(L.liquidosDelDia(estado, Date.now()).total)} mL</h3>${hoy.length ? hoy.map(x => `<div class="lista-datos"><span><strong>${L.horaLocal(x.ts)}</strong> ${x.ml} mL</span>${boton('borrar', 'Borrar', 'enlace', 'liquidos:' + x.id)}</div>`).join('') : '<p class="nota">Nada todavía.</p>'}</div>`;
    } else {
      const res = ['Positivo', 'Negativo', 'No hecho'];
      h += `<form id="f-lab" data-paciente="${estado.id}" class="tarjeta" novalidate>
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
  function tablaCartilla(paraImprimir) {
    const f = estado.ficha;
    const porDia = l => Array.from({ length: 10 }, (_, i) => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === i + 1));
    const R = porDia(estado.registros), O = porDia(estado.orina), Q = porDia(estado.liquidos), Lb = porDia(estado.lab), A = porDia(estado.alarmas);
    const clase = d => ({ Febril: 'febril', 'Crítica': 'critica', 'Recuperación': 'recuperacion' }[L.faseCartilla(d)] || '');
    const fila = (nombre, datos, fn) => `<tr><td>${nombre}</td>${datos.map(dia => `<td>${dia.map(fn).filter(v => v !== '' && v != null && v !== false).map(esc).join('<br>')}</td>`).join('')}</tr>`;
    const val = (k, sufijo) => x => x[k] != null && x[k] !== '' ? `${x[k]}${sufijo || ''}` : '';
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? new Date(f.inicio + 'T12:00') : null;
    return `<div${paraImprimir ? '' : ' class="desliza" tabindex="0" aria-label="Cartilla por días"'}><table><tr><th>Día</th>${R.map((_, i) => `<th class="${clase(i + 1)}">D${i + 1}<br>${L.faseCartilla(i + 1) || '&nbsp;'}</th>`).join('')}</tr>
      <tr><td>Fecha</td>${R.map((_, i) => `<td>${inicio ? fechaCorta(inicio.getTime() + i * 86400000) : ''}</td>`).join('')}</tr>
      ${fila('Fiebre', R, x => x.fiebre ? `${x.fiebre === 'si' ? 'Sí' : 'No'} ${L.horaLocal(x.ts)}` : '')}
      ${fila('Temperatura', R, val('temp', ' °C'))}
      ${fila('Pulso', R, val('pulso'))}
      ${fila('Llenado capilar', R, val('llenado', ' s'))}
      ${fila('Presión', R, x => x.pas != null ? `${x.pas}/${x.pad}` : '')}
      ${fila('Orina', O, L.textoOrina)}
      ${fila('Flujo (mL/kg/h)', O, x => L.flujoUrinario(x.ml, f.peso, x.horas))}
      ${fila('Color', O, val('color'))}
      ${fila('Líquidos (mL)', Q.map(dia => dia.length ? [{ ml: dia.reduce((s, x) => s + x.ml, 0) }] : []), x => x.ml)}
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
      ...estado.orina.map(o => ({ ...o, l: 'orina', t: `Orina: ${L.textoOrina(o)}` })),
      ...estado.liquidos.map(x => ({ ...x, l: 'liquidos', t: `Líquido: ${x.ml} mL` })),
      ...estado.lab.map(l => ({ ...l, l: 'lab', t: 'Análisis: ' + [l.plt != null && `plaquetas ${l.plt}`, l.hto != null && `Hto ${l.hto}%`, l.ns1 && `NS1 ${l.ns1}`].filter(Boolean).join(', ') }))
    ].sort((a, b) => b.ts - a.ts);
    const wa = D.enlaceWhatsApp(L.resumenTexto(estado, Date.now()));
    return `<h1>Para el médico</h1>
      ${estado.ejemplo ? '<p class="falta">Son datos de ejemplo.</p>' : ''}
      <div class="columna"><a class="boton principal" href="${esc(wa.url)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
      ${navigator.share ? boton('compartir', 'Compartir de otra forma') : ''}
      ${boton('copiar', 'Copiar resumen')}${boton('imprimir', 'Imprimir o guardar en PDF')}</div>
      <p class="nota">El resumen lleva datos de salud. Tú eliges a quién enviarlo.${wa.recortado ? ' Por largo, el de WhatsApp no incluye las anotaciones más antiguas.' : ''}</p>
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
    return `<h1>Ficha</h1><form id="f-ficha" data-paciente="${estado.id}" class="tarjeta" novalidate>
      ${t('p-nombre', 'Nombre', f.nombre)}
      <div class="dos">${t('p-edad', 'Edad (años)', f.edad, 'inputmode="numeric"')}${t('p-telefono', 'Teléfono', f.telefono, 'type="tel"')}</div>
      <div class="dos">${t('p-peso', 'Peso actual (kg)', f.peso, 'inputmode="decimal"')}${t('p-talla', 'Talla (m)', f.talla, 'inputmode="decimal"')}</div>
      ${t('p-inicio', '¿Qué día empezaron los síntomas?', f.inicio, `type="date" max="${L.fechaLocal(Date.now())}"`)}
      <h3>Antecedentes</h3>${c('p-dm', 'Diabetes', f.dm)}${c('p-hta', 'Hipertensión', f.hta)}${c('p-gestante', 'Gestante', f.gestante)}
      ${t('p-otro', 'Otro', f.otro)}
      <label for="p-medicamentos">Medicamentos que tomas<textarea id="p-medicamentos" name="p-medicamentos" rows="2">${esc(f.medicamentos)}</textarea></label>
      ${t('p-meta', 'Meta de líquidos al día en mL, solo si te la dio tu médico', f.metaLiquidos, 'inputmode="numeric" autocomplete="off"')}
      <p class="error" role="alert"></p><button class="principal">Guardar ficha</button></form>
      <div class="columna">${boton('borrar-paciente', 'Borrar este paciente y sus anotaciones', 'peligro', estado.id)}</div>
      <p class="nota">Tus datos se guardan solo en este celular.</p>`;
  }

  /* ---------- Más: pacientes, recordatorios, copia, instalación ---------- */
  const diasSugeridos = () => {
    const dia = estado && L.diaEnfermedad(estado.ficha.inicio, Date.now());
    return dia >= 1 ? Math.max(3, 11 - dia) : 10;
  };

  function vistaMas() {
    const horas = libro.recordatorios.horas;
    const dias = diasSugeridos();
    const copiaAnterior = leer(CLAVE_COPIA);
    const instalada = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return `<h1>Más</h1>
      ${avisoMas ? `<div class="tarjeta neutro" role="status"><p>${esc(avisoMas)}</p></div>` : ''}
      <h2>Pacientes</h2>
      <div class="tarjeta">${libro.pacientes.map(p => `<div class="lista-datos"><span><strong>${esc(nombreDe(p))}</strong>${p.ejemplo ? ' (ejemplo)' : ''}${p.alarmas.length ? ' <span class="alerta">Signo de alarma</span>' : ''}</span>${p === estado ? '<span class="nota">Viendo ahora</span>' : boton('activar', 'Ver', 'enlace', p.id)}</div>`).join('')}
      ${boton('nuevo-paciente', 'Agregar paciente')}</div>
      <h2>Recordatorios</h2>
      <form id="f-recordar" class="tarjeta" novalidate>
        <p>El calendario de tu celular te avisa cada día a estas horas.</p>
        <div class="horas">${[0, 1, 2, 3].map(i => `<label for="r-h${i}">Hora ${i + 1}<input type="time" id="r-h${i}" name="r-h${i}" value="${horas[i] || ''}"></label>`).join('')}</div>
        ${campo('r-dias', 'Cuántos días', `value="${dias}" inputmode="numeric" autocomplete="off"`)}
        <p class="error" role="alert"></p><button class="principal">Crear archivo para el calendario</button>
        <p class="nota">Ábrelo con tu calendario para agregar los avisos. O agrégalos uno por uno en Google Calendar:</p>
        <div class="opciones">${horas.map(h => `<a class="boton" href="${esc(D.enlaceGoogle(h, dias, Date.now()))}" target="_blank" rel="noopener noreferrer">${h}</a>`).join('')}</div>
        <p class="nota">El aviso no lleva nombre ni datos, pero sí dice «Vigía Dengue». Si cambias las horas, crea el archivo primero.</p></form>
      <h2>Copia de seguridad</h2>
      <div class="tarjeta"><p>Si borras el navegador o cambias de celular, los datos se pierden. Guarda una copia.</p>
        ${boton('guardar-copia', 'Guardar una copia', 'principal')}
        <p class="nota">${copiaAnterior ? `Última copia: ${fechaCorta(copiaAnterior)} a las ${L.horaLocal(copiaAnterior)}.` : 'Todavía no guardaste ninguna copia.'} La copia tiene datos de salud: guárdala en un lugar seguro.</p>
        <label for="c-archivo" class="boton">Restaurar desde una copia<input type="file" id="c-archivo" accept=".json,application/json" class="oculto"></label>
        <p class="nota">Al restaurar se agrega lo de la copia. Lo que ya está en este celular no se borra.</p>
        ${estado ? boton('csv', `Hoja de cálculo (CSV) de ${esc(nombreDe(estado))}`) : ''}</div>
      <h2>En el celular</h2>
      <div class="tarjeta">
        ${instalada ? '<p>Ya la tienes instalada.</p>' : pedidoInstalar ? boton('instalar', 'Instalar en este celular', 'principal') : `<p><strong>Android:</strong> en Chrome, menú ⋮ y «Instalar app» o «Agregar a pantalla principal».</p><p><strong>iPhone:</strong> en Safari, botón Compartir y «Agregar a inicio».</p><p class="nota">En iPhone, instálala antes de empezar a anotar: lo anotado en Safari no pasa solo a la app instalada (usa una copia).</p>`}
        <p class="nota">${sinInternet ? 'Ya puede abrirse sin internet.' : 'El uso sin internet se activa cuando se abre desde su dirección web.'}</p></div>
      <h2>Tus datos</h2>
      <div class="tarjeta"><p>Todo se guarda solo en este celular. No hay cuenta ni servidor con tus datos.</p><p class="nota">Salen del celular solo si tú los envías, compartes, imprimes o copias.</p>
        ${boton('borrar-todo', 'Borrar todos los datos', 'peligro')}</div>`;
  }

  /* ---------- Primera vez ---------- */
  function vistaBienvenida() {
    return `<h1>Seguimiento del dengue en casa</h1>
      <div class="tarjeta"><p>Anota lo que pide la cartilla, revisa los signos de alarma y muestra todo ordenado en tu control.</p>
      <p>No diagnostica ni reemplaza al médico. Tus datos se quedan en este celular.</p></div>
      <div class="columna">${boton('nuevo-paciente', 'Empezar', 'principal')}${boton('ver-ejemplo', 'Ver un ejemplo')}</div>
      <label for="c-archivo" class="boton">Tengo una copia de seguridad<input type="file" id="c-archivo" accept=".json,application/json" class="oculto"></label>
      ${avisoMas ? `<p class="error" role="status">${esc(avisoMas)}</p>` : ''}
      <p class="nota">Si hay un signo de alarma (dolor de barriga muy fuerte, vómitos que no paran, sangrado, mucho sueño, desmayo, falta de aire), acude al hospital.</p>`;
  }

  /* ---------- Hoja para imprimir ---------- */
  function prepararHoja() {
    if (!estado) { hoja.innerHTML = ''; return; }
    const f = estado.ficha;
    const ant = [f.dm && 'diabetes', f.hta && 'hipertensión', f.gestante && 'gestante', f.otro].filter(Boolean);
    const dato = (t, v) => `<span><b>${t}:</b> ${v != null && v !== '' ? esc(v) : '__________'}</span>`;
    hoja.innerHTML = `<h1>Cartilla de seguimiento de dengue</h1>
      ${estado.ejemplo ? '<p><b>DATOS DE EJEMPLO</b></p>' : ''}
      <p class="datos">${dato('Paciente', f.nombre)}${dato('Edad', f.edad)}${dato('Peso (kg)', f.peso)}${dato('Talla (m)', f.talla)}${dato('Teléfono', f.telefono)}</p>
      <p class="datos">${dato('Inicio de síntomas', f.inicio && f.inicio.split('-').reverse().join('/'))}${dato('Antecedentes', ant.join(', '))}${dato('Medicamentos', f.medicamentos)}</p>
      ${tablaCartilla(true)}
      <p><b>Signos de alarma, acudir de inmediato al hospital:</b> ${L.SIGNOS.map(s => s.nombre.toLowerCase()).join(', ')}.</p>
      <p class="pie">Anotado por el paciente o quien lo cuida con Vigía Dengue. Versión en pruebas, pendiente de revisión médica. Impreso el ${fechaCorta(Date.now())} a las ${L.horaLocal(Date.now())}.</p>`;
  }
  window.addEventListener('beforeprint', prepararHoja);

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
    abrir('preguntas', `<div class="columna"><p class="nota"><strong>${esc(nombreDe(estado))}</strong> · pregunta ${i + 1} de ${n}</p><div class="avance"><div style="width:${(i + 1) / n * 100}%"></div></div></div>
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
    abrir('alarma', `<p><strong>${esc(nombreDe(estado))}</strong></p><h1>Acude ahora al hospital</h1><p>Anotaste un signo de alarma. No esperes al próximo control.</p>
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
  const VISTAS = { hoy: vistaHoy, registrar: vistaRegistrar, graficos: vistaGraficos, medico: vistaMedico, ficha: vistaFicha, mas: vistaMas };
  const vistaActual = () => VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';

  function pintar() {
    const v = vistaActual();
    const problemas = `${guarda ? '' : '<p class="error">Este navegador no está guardando los datos.</p>'}${danado ? '<p class="error">No se pudieron leer unos datos guardados antes. Quedaron apartados en este navegador.</p>' : ''}`;
    const aviso = `<span>Versión en pruebas: falta la revisión médica. No usar con pacientes reales.${estado && estado.ejemplo ? ' <strong>Datos de ejemplo.</strong>' : ''}</span>`;
    if (!estado) {
      app.innerHTML = `<div class="marca"><span>Vigía Dengue</span></div><div class="aviso-prototipo">${aviso}</div>${problemas}${vistaBienvenida()}`;
      return;
    }
    app.innerHTML = `<div class="marca"><span>Vigía Dengue</span><a class="quien" href="#mas" aria-label="Paciente: ${esc(nombreDe(estado))}. Cambiar">${esc(nombreDe(estado))} ▾</a></div>
      <div class="aviso-prototipo">${aviso}${estado.ejemplo ? boton('borrar-paciente', 'Quitar el ejemplo', 'enlace', estado.id) : ''}</div>
      ${problemas}
      ${VISTAS[v]()}
      <nav aria-label="Secciones">${[['hoy', 'Hoy'], ['graficos', 'Gráficos'], ['medico', 'Médico'], ['ficha', 'Ficha'], ['mas', 'Más']].map(([k, t]) => `<a href="#${k}"${k === v || (k === 'hoy' && v === 'registrar') ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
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
    app.querySelectorAll('form[data-paciente]').forEach(form => {
      const d = borrador[claveBorrador(form)];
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
  const claveBorrador = form => form.dataset.paciente + ':' + form.id;
  app.addEventListener('input', e => {
    const form = e.target.form;
    if (!form || !form.dataset.paciente) return;
    (borrador[claveBorrador(form)] = borrador[claveBorrador(form)] || {})[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    escribir(CLAVE_BORRADOR, borrador);
  });
  const limpiarBorrador = prefijo => {
    for (const k of Object.keys(borrador)) if (k.startsWith(prefijo || '')) delete borrador[k];
    escribir(CLAVE_BORRADOR, borrador);
  };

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
      const sinMedir = f.elements['o-sinmedir'].checked;
      const ml = sinMedir ? null : leerNumero(f, 'o-ml', 'el volumen', 0, 3000, true);
      const horas = leerNumero(f, 'o-horas', 'las horas', 0.25, 24);
      if (!sinMedir && (ml === null || horas === null)) throw new Error('Anota el volumen y las horas, o marca que no lo mediste.');
      estado.orina.push({ id: nuevoId(), ts: momento(f, 'o'), ml, horas, color: f.elements['o-color'].value });
    },
    'f-liq'(f) {
      const ml = leerNumero(f, 'q-ml', 'la cantidad', 10, 3000, true);
      if (ml === null) throw new Error('Anota la cantidad.');
      estado.liquidos.push({ id: nuevoId(), ts: momento(f, 'q'), ml });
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
        metaLiquidos: leerNumero(f, 'p-meta', 'la meta de líquidos', 200, 8000, true),
        dm: f.elements['p-dm'].checked, hta: f.elements['p-hta'].checked, gestante: f.elements['p-gestante'].checked,
        otro: v('p-otro'), medicamentos: v('p-medicamentos')
      };
    }
  };

  function recordar(form) {
    const horas = [0, 1, 2, 3].map(i => form.elements['r-h' + i].value).filter(D.horaValida);
    if (!horas.length) throw new Error('Anota al menos una hora.');
    const dias = leerNumero(form, 'r-dias', 'los días', 1, 30, true);
    if (dias === null) throw new Error('Anota cuántos días.');
    libro.recordatorios = D.limpiarRecordatorios({ horas });
    guardarLibro();
    descargar('vigia-dengue-recordatorios.ics', 'text/calendar', D.ics(libro.recordatorios.horas, dias, Date.now()));
    avisoMas = 'Archivo creado. Ábrelo con tu calendario para agregar los avisos.';
    pintar(); window.scrollTo(0, 0);
  }

  app.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    /* Un formulario pintado para otro paciente no se guarda. */
    if (form.dataset.paciente && form.dataset.paciente !== estado.id) return pintar();
    try {
      if (form.id === 'f-recordar') return recordar(form);
      FORMULARIOS[form.id](form);
    } catch (err) {
      form.querySelector('.error').textContent = err.message;
      return;
    }
    limpiarBorrador(claveBorrador(form));
    guardar();
    if (location.hash === '#hoy') pintar(); else location.hash = 'hoy';
  });

  /* ---------- Archivos ---------- */
  function descargar(nombre, tipo, contenido) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  app.addEventListener('change', async e => {
    if (e.target.id !== 'c-archivo' || !e.target.files[0]) return;
    const archivo = e.target.files[0];
    try {
      if (archivo.size > 5e6) throw new Error('El archivo es demasiado grande para ser una copia.');
      const r = D.unir(libro, D.leerCopia(await archivo.text()));
      libro = r.libro; elegirActivo(); guardarLibro();
      avisoMas = `Copia restaurada: ${r.pacientes} paciente(s) y ${r.anotaciones} anotación(es) que faltaban.`;
    } catch (err) { avisoMas = err.message; }
    if (location.hash === '#mas' || !estado) pintar(); else location.hash = 'mas';
    window.scrollTo(0, 0);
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
    'nuevo-paciente'() {
      /* Si hay un paciente en blanco, se usa ese. */
      let p = libro.pacientes.find(x => !x.ejemplo && !x.tocado);
      if (!p) { p = D.paciente(); libro.pacientes.push(p); }
      ver(p.id, 'ficha');
    },
    'ver-ejemplo'() { const p = casoEjemplo(); libro.pacientes.push(p); ver(p.id, 'hoy'); },
    activar(v) { ver(v, 'hoy'); },
    'borrar-paciente'(v) {
      const p = libro.pacientes.find(x => x.id === v);
      if (!p) return;
      if (!(p.ejemplo && !p.tocado) && !confirmar('borrar-paciente' + v, pintarEnSitio)) return;
      libro.pacientes = libro.pacientes.filter(x => x !== p);
      limpiarBorrador(p.id + ':'); elegirActivo(); guardarLibro(); ir('hoy');
    },
    'borrar-todo'() {
      if (!confirmar('borrar-todo', pintarEnSitio)) return;
      libro = D.limpiarLibro(null); borrador = {}; avisoMas = ''; danado = false;
      try { Object.keys(localStorage).filter(k => k.startsWith('vigia-dengue:')).forEach(k => localStorage.removeItem(k)); } catch (e) { guarda = false; }
      elegirActivo(); ir('hoy');
    },
    vaso(v) { estado.liquidos.push({ id: nuevoId(), ts: Date.now(), ml: Number(v) }); guardar(); pintarEnSitio(); },
    'anotar-orina'() { tipoRegistro = 'orina'; ir('registrar'); },
    'anotar-liquido'() { tipoRegistro = 'liq'; ir('registrar'); },
    imprimir() { prepararHoja(); window.print(); },
    async compartir() {
      try { await navigator.share({ title: 'Resumen Vigía Dengue', text: L.resumenTexto(estado, Date.now()) }); }
      catch (e) { if (e.name !== 'AbortError') document.getElementById('copiado').textContent = 'No se pudo compartir. Usa Copiar resumen.'; }
    },
    'guardar-copia'() {
      if (!libro.pacientes.some(p => !p.ejemplo)) { avisoMas = 'Solo hay datos de ejemplo: no hay nada que copiar.'; pintar(); window.scrollTo(0, 0); return; }
      const ahora = Date.now();
      descargar(`vigia-dengue-copia-${L.fechaLocal(ahora)}.json`, 'application/json', D.copia(libro, ahora));
      escribir(CLAVE_COPIA, ahora); pintarEnSitio();
    },
    csv() { descargar(`vigia-dengue-${L.fechaLocal(Date.now())}.csv`, 'text/csv', D.csv(estado)); },
    async instalar() {
      const p = pedidoInstalar;
      if (!p) return;
      pedidoInstalar = null; p.prompt(); await p.userChoice; pintarEnSitio();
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
  function ir(vista) { if (location.hash === '#' + vista) { pintar(); window.scrollTo(0, 0); } else location.hash = vista; }
  function ver(id, vista) {
    libro.activo = id; elegirActivo(); avisoMas = ''; porConfirmar = null; guardarLibro(); ir(vista);
  }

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
  window.addEventListener('hashchange', () => { porConfirmar = null; if (vistaActual() !== 'mas') avisoMas = ''; if (!capa.hidden) cerrar(); else pintar(); window.scrollTo(0, 0); });
  /* Otra pestaña cambió los datos: se vuelven a leer antes de escribir encima. */
  window.addEventListener('storage', e => {
    if (e.key !== null && e.key !== CLAVE) return;
    const yo = estado && estado.id;
    libro = cargarLibro();
    if (libro.pacientes.some(p => p.id === yo)) libro.activo = yo;
    elegirActivo();
    borrador = leer(CLAVE_BORRADOR) || {};
    if (!capa.hidden && (!estado || estado.id !== yo)) cerrar(); else if (capa.hidden) pintarEnSitio();
  });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; if (capa.hidden && vistaActual() === 'mas') pintarEnSitio(); });
  /* Al volver a la app otro día, la pantalla Hoy se actualiza. */
  document.addEventListener('visibilitychange', () => { if (!document.hidden && capa.hidden && vistaActual() === 'hoy') pintarEnSitio(); });
  setInterval(() => { if (!document.hidden && capa.hidden && vistaActual() === 'hoy' && !(document.activeElement && app.contains(document.activeElement) && document.activeElement.matches('input, textarea, select'))) pintarEnSitio(); }, 5 * 60000);

  guardarLibro();
  pintar();

  /* Sin conexión: solo funciona desde una dirección web segura. */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      sinInternet = true;
      if (capa.hidden && vistaActual() === 'mas') pintarEnSitio();
    }).catch(() => {});
  }
})();
