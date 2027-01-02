/* Gráficos, cartilla y lista de anotaciones de un paciente. Los usan la app y el
   panel del médico, para que los dos vean lo mismo. */
(function (raiz) {
  'use strict';
  const L = raiz.Logica;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fechaCorta = ts => L.fechaDMA(L.fechaLocal(ts));
  const cuando = ts => (L.fechaLocal(ts) === L.fechaLocal(Date.now()) ? 'hoy' : fechaCorta(ts)) + ' ' + L.horaLocal(ts);

  /* Color de los trazos de los gráficos, sobre fondo blanco. */
  const TRAZO = '#0d5c63';

  /* Lecturas casi a la misma hora caerían una encima de otra: se separan dentro
     de la columna de su día, sin cambiar el orden. La última, que se dibuja más
     grande, deja algo más de espacio. */
  function separar(puntos, centro, ancho, hueco) {
    for (let i = 0, j = 0; i < puntos.length; i = j) {
      while (j < puntos.length && puntos[j].d === puntos[i].d) j++;
      const g = puntos.slice(i, j), desde = centro(g[0].d) - ancho / 2, ultima = j === puntos.length;
      const h = Math.min(hueco, ancho / Math.max(1, g.length - 1 + (ultima ? 0.6 : 0)));
      const antes = k => h * (ultima && k === g.length - 1 ? 1.6 : 1);
      g.forEach((q, k) => { q.x = Math.max(q.x, k ? g[k - 1].x + antes(k) : desde); });
      for (let k = g.length - 1; k >= 0; k--) g[k].x = Math.min(g[k].x, k < g.length - 1 ? g[k + 1].x - antes(k + 1) : desde + ancho);
    }
  }

  function grafico(f, titulo, unidad, lista, clave, formato) {
    const todos = L.porFecha(lista).filter(x => x[clave] != null);
    const puntos = todos.map(x => {
      const d = L.diaEnfermedad(f.inicio, x.ts), t = new Date(x.ts);
      return { d, x: 46 + (d - 1 + (t.getHours() + t.getMinutes() / 60) / 24) * 27.4, v: x[clave], ts: x.ts };
    }).filter(p => p.d >= 1 && p.d <= 10);
    let h = `<div class="tarjeta"><h3>${titulo} (${unidad})</h3>`;
    if (!puntos.length) return h + `<p class="nota">${todos.length ? 'No hay datos entre el día 1 y el 10. Revisa la fecha de inicio en la ficha.' : 'Todavía no hay datos.'}</p></div>`;
    let min = Math.min(...puntos.map(p => p.v)), max = Math.max(...puntos.map(p => p.v));
    const margen = (max - min) * 0.15 || Math.max(1, max * 0.05);
    min -= margen; max += margen;
    const X = x => 46 + (x - 1) * 27.4, Y = v => 120 - (v - min) / (max - min) * 100;
    separar(puntos, d => X(d + 0.5), 24, 9);
    const marcar = clave === 'temp';
    let g = `<svg viewBox="0 0 340 146" role="img" aria-label="${titulo} por día de enfermedad">`;
    if (marcar) g += `<rect x="${X(CUIDADO[0])}" y="4" width="${X(CUIDADO[1] + 1) - X(CUIDADO[0])}" height="142" fill="#fff0b8" class="franja"/>`;
    for (let i = 0; i < 3; i++) {
      const v = min + margen / 2 + (max - min - margen) * i / 2;
      g += `<line x1="46" x2="320" y1="${Y(v)}" y2="${Y(v)}" stroke="#dcebea" class="guia"/><text x="40" y="${Y(v) + 4}" text-anchor="end">${formato(v)}</text>`;
    }
    for (let d = 1; d <= 10; d++) g += `<text x="${X(d + 0.5)}" y="142" text-anchor="middle">D${d}</text>`;
    g += `<polyline points="${puntos.map(p => p.x + ',' + Y(p.v)).join(' ')}" fill="none" stroke="${TRAZO}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="trazo"/>`;
    for (const p of puntos) {
      const txt = `D${p.d}, ${cuando(p.ts)}: ${p.v.toLocaleString('es-PE')} ${unidad}`;
      g += `<circle cx="${p.x}" cy="${Y(p.v)}" r="4.5" fill="${TRAZO}" stroke="#fff" stroke-width="2" class="marcado"/><circle class="toque" cx="${p.x}" cy="${Y(p.v)}" r="13" tabindex="0" data-accion="punto" data-valor="${esc(txt)}"><title>${esc(txt)}</title></circle>`;
    }
    const u = puntos[puntos.length - 1];
    const baja = puntos.length > 1 && puntos[puntos.length - 2].v > u.v && Y(u.v) < 112;
    g += `<text class="punto-valor" x="${u.x}" y="${Y(u.v) + (baja ? 18 : -10)}" text-anchor="middle">${u.v.toLocaleString('es-PE')}</text></svg>`;
    if (marcar) g += '<p class="nota">En amarillo, los días 3 al 7: más cuidado. No son días fijos.</p>';
    return h + g + `<p class="nota lectura" aria-live="polite">Toca un punto para ver el dato.</p></div>`;
  }

  function graficos(p) {
    const f = p.ficha;
    return `${grafico(f, 'Temperatura', '°C', p.registros, 'temp', v => v.toFixed(1))}
      ${grafico(f, 'Plaquetas', '/mm³', p.lab, 'plt', v => Math.round(v / 1000) + ' mil')}
      ${grafico(f, 'Hematocrito', '%', p.lab, 'hto', v => v.toFixed(0))}
      <p class="nota">Los gráficos solo muestran lo que anotaste. No dicen si un número está bien o mal.</p>`;
  }

  /* Días de más cuidado que se pintan en los gráficos de temperatura: 3 a 7
     (NTS 211: la fase crítica empieza al bajar la fiebre, entre el día 3 y el 7).
     Incluye los D5 y D6 de la cartilla. Falta que un médico lo apruebe. */
  const CUIDADO = [3, 7];

  /* La curva de temperatura sobre los 10 días de la cartilla. Marca los días de
     más cuidado; no marca ningún límite de temperatura. */
  function curva(p, ahora) {
    const f = p.ficha, hoy = L.diaEnfermedad(f.inicio, ahora);
    if (hoy == null) return '';
    /* En celulares bajos o con letra grande se acorta la curva, sin achicar las
       letras, para que el botón de revisar siga a la vista. */
    const alto_ = raiz.innerHeight, grande = raiz.document && raiz.document.documentElement.classList.contains('letra-grande');
    const W = 350, H = alto_ < 700 ? 136 : grande || alto_ < 760 ? 172 : 228, paso = (W - 20) / 10;
    const x = d => 10 + paso * (d - 0.5);
    const puntos = L.porFecha(p.registros).filter(r => r.temp != null).map(r => {
      const d = L.diaEnfermedad(f.inicio, r.ts), t = new Date(r.ts);
      return { d, x: x(d) + ((t.getHours() + t.getMinutes() / 60) / 24 - 0.5) * paso * 0.8, v: r.temp };
    }).filter(q => q.d >= 1 && q.d <= 10);
    separar(puntos, x, paso * 0.9, 11);
    const bajo = Math.min(36.5, ...puntos.map(q => q.v)) - 0.3, alto = Math.max(39.5, ...puntos.map(q => q.v)) + 0.3;
    const y = v => 54 + (alto - v) / (alto - bajo) * (H - (H < 150 ? 92 : 108));
    const grados = v => `${v.toFixed(1)}°`;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Temperatura por día de enfermedad. En amarillo, los días 3 al 7: más cuidado.">`;
    const desde = x(CUIDADO[0]) - paso / 2, largo = paso * (CUIDADO[1] - CUIDADO[0] + 1);
    g += `<rect x="${desde}" y="0" width="${largo}" height="${H - 30}" fill="#ffd23f" opacity=".16"/><rect x="${desde}" y="${H - 30}" width="${largo}" height="30" fill="#ffd23f"/>`;
    g += `<text class="cuidado" x="${desde + largo / 2}" y="18" text-anchor="middle">Más cuidado</text>`;
    if (puntos.length) {
      const u = puntos[puntos.length - 1], primero = puntos[0];
      let d = `M${primero.x},${y(primero.v)}`;
      for (let i = 1; i < puntos.length; i++) {
        const a = puntos[i - 1], b = puntos[i], m = (a.x + b.x) / 2;
        d += `C${m},${y(a.v)} ${m},${y(b.v)} ${b.x},${y(b.v)}`;
      }
      /* La curva va sobre la franja verde: blanca, con la última lectura en amarillo. */
      g += `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
      g += puntos.slice(0, -1).map(q => `<circle cx="${q.x}" cy="${y(q.v)}" r="4.5" fill="#fff"/>`).join('');
      g += `<circle cx="${u.x}" cy="${y(u.v)}" r="10" fill="#ffd23f"/>`;
      /* La cifra de ahora va a la derecha del punto, donde la línea no pasa. Si ya
         no cabe (últimos días), arriba o abajo. */
      const arriba = y(u.v) > 76, alLado = u.x + 84 <= W;
      g += `<text class="valor-curva ultimo" x="${alLado ? u.x + 15 : Math.min(u.x, W - 28)}" y="${y(u.v) + (alLado ? 8 : arriba ? -17 : 30)}" text-anchor="${alLado ? 'start' : 'middle'}">${grados(u.v)}</text>`;
      if (puntos.length > 1 && u.x - primero.x > 56) g += `<text class="valor-curva" x="${Math.max(primero.x, 18)}" y="${y(primero.v) - 11}" text-anchor="middle">${grados(primero.v)}</text>`;
    } else {
      g += `<text class="sin" x="${W / 2}" y="${H / 2}" text-anchor="middle">Anota la temperatura para ver la curva.</text>`;
    }
    /* Hoy va en un cuadro blanco; los días de más cuidado, sobre amarillo. */
    for (let n = 1; n <= 10; n++) {
      if (n === hoy) g += `<rect x="${x(n) - 13}" y="${H - 27}" width="26" height="24" rx="6" fill="#fff"/>`;
      g += `<text class="dia${n === hoy ? ' hoy-dia' : n >= CUIDADO[0] && n <= CUIDADO[1] ? ' de-cuidado' : ''}" x="${x(n)}" y="${H - 9}" text-anchor="middle">${n}</text>`;
    }
    return `<a class="curva" href="#resumen">${g}</svg><span class="leyenda">Días 3 al 7: más cuidado, sobre todo si baja la fiebre. No son fijos: vigila siempre.</span></a>`;
  }

  const textoLab = l => [l.plt != null && `plaquetas ${l.plt}`, l.hto != null && `Hto ${l.hto}%`, l.leu != null && `leucocitos ${l.leu}`,
    l.tgo != null && `TGO ${l.tgo}`, l.tgp != null && `TGP ${l.tgp}`, l.ns1 && `NS1 ${l.ns1}`, l.igm && `IgM ${l.igm}`, l.pcr && `PCR ${l.pcr}`,
    l.lepto && `leptospirosis: ${l.lepto}`].filter(Boolean).join(', ');

  /* Todo lo anotado de un paciente, lo más reciente primero. */
  function renglones(p) {
    return [
      ...p.alarmas.map(a => ({ ...a, l: 'alarmas', t: `Alarma: ${L.nombreSigno(a.signo)}` })),
      ...p.controles.map(c => {
        const r = L.SIGNOS.map(s => c.respuestas[s.id]);
        const t = r.includes('si') ? 'con un Sí' : r.includes('nose') ? 'con dudas' : r.filter(v => v === 'no').length === 8 ? 'No a los 8 signos' : 'incompleto';
        const falta = L.senales(p).some(a => a.porRevisar && a.id === c.id);
        return { ...c, l: 'controles', t: `Preguntas de alarma: ${t}${falta ? ' (revisar: falta la señal en lo anotado)' : ''}` };
      }),
      ...p.registros.map(r => ({ ...r, l: 'registros', t: [L.textoFiebre(r, p.registros), r.temp != null && `${r.temp} °C${L.lugarTemp(r)}${L.remedioTemp(r)}`, r.pulso != null && `pulso ${r.pulso}`, r.llenado != null && `llenado ${r.llenado} s`, r.pas != null && `PA ${r.pas}/${r.pad}`].filter(Boolean).join(', ') })),
      ...p.orina.map(o => ({ ...o, l: 'orina', t: `Orina: ${L.textoOrina(o)}` })),
      ...p.liquidos.map(x => ({ ...x, l: 'liquidos', t: x.noTolera ? 'No pudo tomar líquidos o los vomitó' : `Líquido: ${x.ml} mL${x.sro ? ' · suero oral' : ''}` })),
      ...(p.vomitos || []).map(x => ({ ...x, l: 'vomitos', t: 'Vómito' })),
      ...(p.remedios || []).map(x => ({ ...x, l: 'remedios', t: `Remedio: ${x.nombre}${x.mg ? ` · ${x.mg} mg` : ''}` })),
      ...p.lab.map(l => ({ ...l, l: 'lab', t: 'Análisis: ' + textoLab(l) })),
      ...(p.atenciones || []).map(a => ({ ...a, l: 'atenciones', t: L.textoAtencion(a) }))
    ].sort((a, b) => b.ts - a.ts);
  }

  function tablaCartilla(p, paraImprimir) {
    const f = p.ficha;
    const porDia = l => Array.from({ length: 10 }, (_, i) => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === i + 1));
    const R = porDia(p.registros), O = porDia(p.orina), Q = porDia(p.liquidos), Lb = porDia(p.lab), A = porDia(L.senales(p));
    const clase = d => ({ Febril: 'febril', 'Crítica': 'critica', 'Recuperación': 'recuperacion' }[L.faseCartilla(d)] || '');
    const fila = (nombre, datos, fn) => `<tr><td>${nombre}</td>${datos.map(dia => `<td>${dia.map(fn).filter(v => v !== '' && v != null && v !== false).map(esc).join('<br>')}</td>`).join('')}</tr>`;
    const val = (k, sufijo) => x => x[k] != null && x[k] !== '' ? `${x[k]}${sufijo || ''}` : '';
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? new Date(f.inicio + 'T12:00') : null;
    /* Lo que la tabla no puede ubicar (sin fecha de inicio, o fuera de los días
       1 a 10) va en una lista aparte, para que no se pierda. */
    const fuera = renglones(p).filter(x => {
      const d = L.diaEnfermedad(f.inicio, x.ts);
      return x.l !== 'controles' && x.l !== 'atenciones' && !(d >= 1 && d <= 10);
    }).reverse();
    const resto = fuera.length ? `<div class="fuera"><p class="nota"><b>${inicio ? 'Anotaciones fuera de los días 1 a 10' : 'Sin fecha de inicio de síntomas: estas anotaciones no tienen día'}</b></p>
      <ul>${fuera.map(x => `<li><span>${fechaCorta(x.ts)} ${L.horaLocal(x.ts)}</span> <span>${esc(x.t)}</span></li>`).join('')}</ul></div>` : '';
    const atenciones = L.porFecha(p.atenciones || []);
    const atencion = atenciones.length ? `<div class="fuera"><p class="nota"><b>Atención en un servicio de salud</b></p>
      <ul>${atenciones.map(x => `<li><span>${fechaCorta(x.ts)} ${L.horaLocal(x.ts)}</span> <span>${esc(L.textoAtencion(x))}</span></li>`).join('')}</ul></div>` : '';
    return `<div${paraImprimir ? '' : ' class="desliza" tabindex="0" aria-label="Cartilla por días"'}><table><tr><th>Día</th>${R.map((_, i) => `<th class="${clase(i + 1)}">D${i + 1}<br>${L.faseCartilla(i + 1) || '&nbsp;'}</th>`).join('')}</tr>
      <tr><td>Fecha</td>${R.map((_, i) => `<td>${inicio ? fechaCorta(inicio.getTime() + i * 86400000) : ''}</td>`).join('')}</tr>
      ${fila('Fiebre', R, x => x.fiebre ? `${x.fiebre === 'si' ? 'Sí' : 'No'}${L.fiebreDudosa(x, p.registros) ? ' (revisar)' : ''} ${L.horaLocal(x.ts)}` : '')}
      ${fila('Temperatura', R, val('temp', ' °C'))}
      ${fila('Pulso', R, val('pulso'))}
      ${fila('Llenado capilar', R, val('llenado', ' s'))}
      ${fila('Presión', R, x => x.pas != null ? `${x.pas}/${x.pad}` : '')}
      ${fila('Orina', O, L.textoOrina)}
      ${fila('Flujo (mL/kg/h)', O, x => L.flujoUrinario(x.ml, f.peso, x.horas))}
      ${fila('Color', O, val('color'))}
      ${fila('Líquidos (mL)', Q.map(dia => [
        ...(dia.some(x => !x.noTolera) ? [String(dia.reduce((s, x) => s + x.ml, 0))] : []),
        ...dia.filter(x => x.noTolera).map(x => `No toleró ${L.horaLocal(x.ts)}`)
      ]), x => x)}
      ${p.liquidos.some(x => x.sro) ? fila('De eso, suero oral (mL)', Q.map(dia => dia.some(x => x.sro) ? [{ ml: dia.reduce((s, x) => s + (x.sro ? x.ml : 0), 0) }] : []), x => x.ml) : ''}
      ${(p.vomitos || []).length ? fila('Vómitos (veces)', porDia(p.vomitos).map(dia => dia.length ? [String(dia.length)] : []), x => x) : ''}
      ${(p.remedios || []).length ? fila('Remedios tomados', porDia(p.remedios), x => `${x.nombre}${x.mg ? ` ${x.mg} mg` : ''} ${L.horaLocal(x.ts)}`) : ''}
      ${fila('Signo de alarma', A, L.textoSenal)}
      ${fila('Hematocrito (%)', Lb, val('hto'))}${fila('Leucocitos', Lb, val('leu'))}${fila('Plaquetas', Lb, val('plt'))}
      ${fila('TGO / TGP', Lb, x => x.tgo != null || x.tgp != null ? `${x.tgo ?? '?'} / ${x.tgp ?? '?'}` : '')}
      ${fila('NS1', Lb, val('ns1'))}${fila('IgM', Lb, val('igm'))}${fila('PCR', Lb, val('pcr'))}${fila('Leptospirosis', Lb, val('lepto'))}
      </table></div>${atencion}${resto}<p class="nota nota-fases">El peligro suele llegar cuando se va la fiebre. No siempre es el mismo día.</p>`;
  }

  /* Lo que sale en el PDF: datos arriba, un resumen de lo último y la tabla con
     los días anotados. Va en español, para el médico. */
  /* Con `sinNombre` la hoja sale sin nombre ni teléfono, con la raya para llenar. */
  function modeloHoja(p, ahora, opciones) {
    const f = opciones && opciones.sinNombre ? { ...p.ficha, nombre: '', telefono: '' } : p.ficha;
    const cuandoPdf = ts => `${fechaCorta(ts)} ${L.horaLocal(ts)}`;
    const hay = v => v != null && v !== '';
    const raya = (v, sufijo) => hay(v) ? `${v}${sufijo || ''}` : '______';
    const miles = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const inicio = L.diaEnfermedad(f.inicio, ahora) == null ? null : new Date(f.inicio + 'T12:00');
    const dia = L.diaEnfermedad(f.inicio, ahora);

    const ultimos = (lista, k) => L.porFecha(lista).filter(x => hay(x[k])).slice(-2).reverse();
    const cajaLab = (titulo, k, formato) => {
      const [u, antes] = ultimos(p.lab, k);
      return u ? { titulo, valor: formato(u[k]), detalle: [fechaCorta(u.ts), antes && `antes ${formato(antes[k])}`].filter(Boolean).join(' · ') }
        : { titulo, valor: 'Sin anotar', detalle: '' };
    };
    const [temp] = ultimos(p.registros, 'temp');
    const orina = L.porFecha(p.orina).filter(o => !o.nose).pop();
    const flujo = orina ? L.flujoUrinario(orina.ml, f.peso, orina.horas) : null;
    const alarmas = L.senales(p);
    const control = L.porFecha(p.controles).pop();
    const dudas = control ? L.SIGNOS.filter(s => control.respuestas[s.id] === 'nose').map(s => s.nombre) : [];
    const todoNo = control && L.SIGNOS.every(s => control.respuestas[s.id] === 'no');
    /* "Ninguno" solo si hoy respondió No a todas las preguntas y no queda una
       temperatura o una fiebre por revisar. «Hoy», como en la pantalla de inicio. */
    const viejo = todoNo && L.estadoControl(p, ahora).tipo !== 'todo_no';
    const porRevisar = todoNo && (L.estadoFiebre(p, ahora).tipo === 'revisar' || !!(temp && L.fiebreDudosa(temp, p.registros)));
    const respondioNo = todoNo ? `Respondió No a las ${L.SIGNOS.length} preguntas el ${cuandoPdf(control.ts)}` : '';
    /* Lo grave anotado después de ese control manda sobre el «Ninguno». */
    const sinAprobar = raiz.Provisional ? raiz.Provisional.graves(p, ahora).map(g => ({ ts: g.ts, titulo: g.texto })) : [];
    const despues = todoNo ? [...new Set([...L.datosGraves(p, ahora), ...sinAprobar].filter(g => g.ts > control.ts).sort((a, b) => b.ts - a.ts)
      .map(g => g.titulo.replace(/^Anotaste /, '')))] : [];
    const cajaAlarma = alarmas.length
      ? { titulo: 'Signos de alarma', valor: `Sí, ${alarmas.length}`, detalle: 'Ver la lista de abajo', alerta: true }
      : despues.length ? { titulo: 'Signos de alarma', valor: 'Por revisar', detalle: `${respondioNo}. Después anotó: ${despues.slice(0, 2).join('; ')}${despues.length > 2 ? ' y más' : ''}.`, alerta: true }
      : viejo || porRevisar ? { titulo: 'Signos de alarma', valor: 'Por revisar', detalle: `${respondioNo}. ${viejo ? 'Falta revisarlas hoy.' : 'Revisa la temperatura y la fiebre.'}`, alerta: true }
      : todoNo ? { titulo: 'Signos de alarma', valor: 'Ninguno', detalle: respondioNo }
      : dudas.length ? { titulo: 'Signos de alarma', valor: 'Con dudas', detalle: `${cuandoPdf(control.ts)}: ${dudas.join(', ').toLowerCase()}`, alerta: true }
      : { titulo: 'Signos de alarma', valor: 'Sin anotar', detalle: '' };

    const resumen = [
      { titulo: 'Día de enfermedad', valor: dia >= 1 ? String(dia) : 'Sin fecha', detalle: fechaCorta(ahora) },
      temp ? { titulo: 'Última temperatura', valor: `${temp.temp} °C`, detalle: cuandoPdf(temp.ts) + L.lugarTemp(temp) + L.remedioTemp(temp) + (L.fiebreDudosa(temp, p.registros) ? ' · revisar fiebre' : ''), alerta: !!L.fiebreDudosa(temp, p.registros) } : { titulo: 'Última temperatura', valor: 'Sin anotar', detalle: '' },
      orina ? { titulo: 'Último flujo de orina', valor: flujo != null ? String(flujo) : L.textoOrina(orina), detalle: (flujo != null ? 'mL/kg/h · ' : '') + cuandoPdf(orina.ts) }
        : { titulo: 'Último flujo de orina', valor: 'Sin anotar', detalle: '' },
      cajaLab('Plaquetas', 'plt', miles),
      cajaLab('Hematocrito', 'hto', v => `${v} %`),
      cajaAlarma
    ];

    /* Solo las columnas de los días con algo anotado; si son pocos, se completa
       hasta 5 para que la tabla no quede estirada. */
    const conDatos = new Set();
    for (const lista of [p.registros, p.orina, p.liquidos, p.lab, alarmas, p.vomitos || [], p.remedios || []]) for (const x of lista) {
      const d = L.diaEnfermedad(f.inicio, x.ts);
      if (d >= 1 && d <= 10) conDatos.add(d);
    }
    let dias = [...conDatos].sort((a, b) => a - b);
    if (inicio) {
      for (let d = (dias[dias.length - 1] || 0) + 1; dias.length < 5 && d <= 10; d++) dias.push(d);
      for (let d = 10; dias.length < 5 && d >= 1; d--) if (!dias.includes(d)) dias.push(d);
      dias.sort((a, b) => a - b);
    }
    const porDia = l => dias.map(d => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === d));
    const R = porDia(p.registros), O = porDia(p.orina), Q = porDia(p.liquidos), Lb = porDia(p.lab), A = porDia(alarmas), Rm = porDia(p.remedios || []);
    const fila = (nombre, datos, fn) => [nombre, datos.map(x => x.map(fn).filter(hay).map(String))];
    const val = (k, sufijo) => x => hay(x[k]) ? `${x[k]}${sufijo || ''}` : '';
    const grupos = [
      ['Signos vitales', [
        fila('Fiebre', R, x => x.fiebre ? `${x.fiebre === 'si' ? 'Sí' : 'No'}${L.fiebreDudosa(x, p.registros) ? ' (revisar)' : ''} ${L.horaLocal(x.ts)}` : ''),
        fila('Temperatura (°C)', R, val('temp')),
        fila('Pulso', R, val('pulso')),
        fila('Llenado capilar', R, val('llenado', ' s')),
        fila('Presión arterial', R, x => hay(x.pas) ? `${x.pas}/${x.pad}` : '')
      ]],
      ['Orina, líquidos y alarma', [
        fila('Orina (mL / horas)', O, x => x.nose ? 'no sabe' : x.ml == null ? 'sin medir' : hay(x.horas) ? `${x.ml} / ${x.horas}` : `${x.ml}`),
        fila('Flujo (mL/kg/h)', O, x => L.flujoUrinario(x.ml, f.peso, x.horas)),
        fila('Color de la orina', O, val('color')),
        ['Líquidos (mL)', Q.map(x => [...(x.some(y => !y.noTolera) ? [String(x.reduce((s, y) => s + y.ml, 0))] : []), ...x.filter(y => y.noTolera).map(y => `No toleró ${L.horaLocal(y.ts)}`)])],
        ...(p.liquidos.some(x => x.sro) ? [['De eso, suero oral (mL)', Q.map(x => x.some(y => y.sro) ? [String(x.reduce((s, y) => s + (y.sro ? y.ml : 0), 0))] : [])]] : []),
        ...(p.vomitos && p.vomitos.length ? [['Vómitos (veces)', porDia(p.vomitos).map(x => x.length ? [String(x.length)] : [])]] : []),
        ...(p.remedios && p.remedios.length ? [fila('Remedios tomados', Rm, x => `${x.nombre}${x.mg ? ` ${x.mg} mg` : ''} ${L.horaLocal(x.ts)}`)] : []),
        fila('Signo de alarma', A, L.textoSenal)
      ]],
      ['Laboratorio', [
        fila('Hematocrito (%)', Lb, val('hto')),
        fila('Leucocitos', Lb, val('leu')),
        fila('Plaquetas', Lb, val('plt')),
        fila('TGO / TGP', Lb, x => hay(x.tgo) || hay(x.tgp) ? `${x.tgo ?? '?'} / ${x.tgp ?? '?'}` : ''),
        ['NS1 / IgM / PCR', Lb.map(x => x.flatMap(y => ['ns1', 'igm', 'pcr'].filter(k => y[k]).map(k => `${k === 'ns1' ? 'NS1' : k === 'igm' ? 'IgM' : 'PCR'} ${y[k]}`)))],
        fila('¿Leptospirosis?', Lb, val('lepto'))
      ]]
    ];
    const fuera = renglones(p).filter(x => {
      const d = L.diaEnfermedad(f.inicio, x.ts);
      return x.l !== 'controles' && x.l !== 'atenciones' && !(d >= 1 && d <= 10);
    }).reverse();

    return {
      nombre: f.nombre || 'Paciente: ______________',
      ejemplo: !!p.ejemplo,
      datos: [
        `Edad: ${L.textoEdad(f) || '______'} · Peso: ${raya(f.peso, ' kg')} · Talla: ${raya(f.talla, ' m')} · Teléfono: ${raya(f.telefono)}`,
        `Inicio de síntomas: ${inicio ? L.fechaDMA(f.inicio) : '______'}`,
        `Antecedentes: ${L.antecedentes(f).join(', ') || '______'}`,
        `Medicamentos: ${raya(f.medicamentos)}`,
        ...(f.metaLiquidos ? [`Meta de líquidos indicada: ${miles(f.metaLiquidos)} mL al día`] : []),
        ...(f.exposicion ? [`Leptospirosis: ${L.lineaLepto(f.exposicion)}`] : []),
        ...(L.textoCitaVencida(p, ahora) ? [L.textoCitaVencida(p, ahora)] : []),
        ...(L.hayFuturas(p, ahora) ? ['Ojo: hay anotaciones con una fecha que todavía no llega. Revísalas.'] : [])
      ],
      resumen,
      /* Las señales de alarma ya van en su propio renglón. */
      importante: L.destacados(p, ahora).filter(x => x.tipo !== 'alarma').map(x => x.texto),
      alarmas: alarmas.map(a => `${L.textoSenal(a)} (${cuandoPdf(a.ts)})`),
      dias: dias.map(d => `D${d} · ${fechaCorta(inicio.getTime() + (d - 1) * 86400000)}`),
      /* Los colores de cada día son los de la cartilla en papel. */
      fases: dias.map(d => L.faseCartilla(d) || ''),
      grupos: dias.length ? grupos : [],
      atencionTitulo: 'Atención en un servicio de salud',
      atenciones: L.porFecha(p.atenciones || []).map(a => `${cuandoPdf(a.ts)}  ${L.textoAtencion(a)}`),
      fueraTitulo: inicio ? 'Anotaciones fuera de los días 1 a 10' : 'Sin fecha de inicio de síntomas: estas anotaciones no tienen día',
      fuera: fuera.map(x => `${cuandoPdf(x.ts)}  ${x.t}`),
      signos: L.SIGNOS.map(s => s.nombre.toLowerCase()).join(', ') + '.',
      peligro: 'El peligro suele llegar cuando se va la fiebre. No siempre es el mismo día.',
      pie: `Anotado por el paciente o quien lo cuida con Vigía Dengue. Versión en pruebas, pendiente de revisión médica. Impreso el ${fechaCorta(ahora)} a las ${L.horaLocal(ahora)}.`,
      credito: 'Inspirada en la cartilla de seguimiento del Dr. Juan C. Celis Salinas.'
    };
  }

  function anotaciones(p, accion, aviso) {
    const items = renglones(p);
    return `<div class="lista">${items.length ? items.map(x => `<div class="renglon"><span><strong>${esc(x.t)}</strong><small>${cuando(x.ts)}</small>${aviso ? aviso(x) : ''}</span>${accion ? accion(x) : ''}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }

  /* ---------- Lista de hospitales ---------- */
  /* Los de la provincia elegida, separados en los del distrito y los demás. */
  function porLugar(lista, departamento, provincia, distrito) {
    const enDep = lista.filter(x => x[0] === departamento);
    const enProv = provincia ? enDep.filter(x => x[1] === provincia) : [];
    const enDist = distrito ? enProv.filter(x => x[11] === distrito) : [];
    return { enDep, enProv, enDist, resto: enProv.filter(x => !enDist.includes(x)) };
  }
  /* Una fila de Hospitales.lista: 0 departamento, 1 provincia, 2 distrito,
     3 nombre, 4 es hospital, 5 institución, 6 dirección, 7 teléfono,
     8 latitud, 9 longitud, 10 con unidad de dengue (UVICLIN), 11 código del distrito,
     12 camas de hospital [libres, total], 13 camas de dengue [libres, total];
     0 si el tablero del Minsa no las trae, 14 código del establecimiento. */
  const INSTITUCIONES = { M: 'Minsa', R: 'Gobierno Regional', E: 'EsSalud' };
  const telefonoTexto = t => /^9\d{8}$/.test(t) ? t.replace(/(\d{3})(\d{3})/, '$1 $2 ')
    : t.startsWith('01') ? `(01) ${t.slice(2, 5)} ${t.slice(5)}` : `(${t.slice(0, 3)}) ${t.slice(3, 6)} ${t.slice(6)}`;
  const km = (lat, lon, x) => Math.hypot((x[8] - lat) * 111, (x[9] - lon) * 111 * Math.cos(lat * Math.PI / 180));
  /* Los más cercanos en línea recta. Los que no tienen punto en el mapa no entran. */
  const masCercanos = (lista, lat, lon, cuantos = 8) => lista.filter(x => x[8])
    .map(x => ({ x, km: km(lat, lon, x) })).sort((a, b) => a.km - b.km).slice(0, cuantos);
  /* Indicaciones hasta el lugar. Solo va el destino: el punto de partida lo pone
     Google Maps y la app no lo envía. */
  const comoLlegar = x => 'https://www.google.com/maps/dir/?api=1&destination=' + (x[8] ? `${x[8]},${x[9]}` : encodeURIComponent(`${x[3]}, ${x[2]}, ${x[0]}, Perú`));
  /* Camas libres según el tablero, siempre con la fecha del dato: no es lo que
     hay en este momento. «datos» trae la lectura del día (o null), la fecha de
     la copia que va en la app y la fecha de hoy. */
  function camas(x, datos) {
    const { dengue, hosp } = raiz.Camas.de(x, datos.lectura, datos.base);
    /* Si el tablero no informa un hospital o una unidad de dengue, se dice. */
    if (!dengue && !hosp) return datos.lectura && (x[10] || /^II/.test(x[15] || '')) ? '<p class="nota">Camas: sin dato del Minsa.</p>' : '';
    const renglon = (texto, c) => c ? `<p class="camas">${texto}: ${c[0]} de ${c[1]}</p>` : '';
    const dia = c => L.fechaDMA(c[2]);
    const fechas = dengue && hosp && dengue[2] !== hosp[2]
      ? `Dato del Minsa: dengue del ${dia(dengue)}, hospital del ${dia(hosp)}. Hoy puede ser distinto.`
      : `Dato del Minsa del ${dia(dengue || hosp)}. Hoy puede ser distinto.`;
    const vieja = [dengue, hosp].some(c => c && raiz.Camas.vieja(c[2], datos.hoy));
    return `${renglon('Camas libres para dengue', dengue)}${renglon('Camas libres de hospital, para cualquier enfermedad', hosp)}<p class="nota">${fechas} <span>El tablero no dice la hora.</span></p>${vieja ? '<p class="nota">Este dato ya tiene varios días.</p>' : ''}`;
  }
  function lugar(x, datos, distancia, numero) {
    const lejos = distancia == null ? '' : distancia < 1 ? ' · a menos de 1 km' : ` · a ${Math.round(distancia)} km`;
    return `<article class="lugar"><h3>${numero ? `<span class="numero">${numero}</span> ` : ''}${esc(x[3])}</h3>
      <p class="nota">${[INSTITUCIONES[x[5]], x[15] && `categoría ${esc(x[15])}`, esc(x[2])].filter(Boolean).join(' · ')}${lejos}</p>
      ${x[6] ? `<p class="nota">${esc(x[6])}</p>` : ''}
      ${x[10] ? `<p class="uviclin">Unidad de dengue (UVICLIN), según el Minsa</p>` : ''}
      ${camas(x, datos)}
      <div class="acciones">${x[7] ? `<a class="boton principal" href="tel:${x[7]}">Llamar ${telefonoTexto(x[7])}</a>` : '<p class="nota">Sin teléfono registrado.</p>'}
      <a class="boton" href="${comoLlegar(x)}" target="_blank" rel="noopener noreferrer">Cómo llegar</a></div></article>`;
  }

  raiz.Vistas = { esc, telefonoTexto, masCercanos, porLugar, lugar, fechaCorta, cuando, curva, graficos, tablaCartilla, anotaciones, modeloHoja };
})(window);
