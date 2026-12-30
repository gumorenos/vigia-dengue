/* Gráficos, cartilla y lista de anotaciones de un paciente. Los usan la app y el
   panel del médico, para que los dos vean lo mismo. */
(function (raiz) {
  'use strict';
  const L = raiz.Logica;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fechaCorta = ts => { const [, m, d] = L.fechaLocal(ts).split('-'); return `${d}/${m}`; };
  const cuando = ts => (L.fechaLocal(ts) === L.fechaLocal(Date.now()) ? 'hoy' : fechaCorta(ts)) + ' ' + L.horaLocal(ts);

  /* El naranja de los trazos es el oscuro, para que se vea sobre el fondo claro. */
  const TRAZO = '#b9530c';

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
    let g = `<svg viewBox="0 0 340 146" role="img" aria-label="${titulo} por día de enfermedad">`;
    for (let i = 0; i < 3; i++) {
      const v = min + margen / 2 + (max - min - margen) * i / 2;
      g += `<line x1="46" x2="320" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6dcc6"/><text x="40" y="${Y(v) + 4}" text-anchor="end">${formato(v)}</text>`;
    }
    for (let d = 1; d <= 10; d++) g += `<text x="${X(d + 0.5)}" y="142" text-anchor="middle">D${d}</text>`;
    g += `<polyline points="${puntos.map(p => p.x + ',' + Y(p.v)).join(' ')}" fill="none" stroke="${TRAZO}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    for (const p of puntos) {
      const txt = `D${p.d}, ${cuando(p.ts)}: ${p.v.toLocaleString('es-PE')} ${unidad}`;
      g += `<circle cx="${p.x}" cy="${Y(p.v)}" r="4.5" fill="${TRAZO}" stroke="#fffdf8" stroke-width="2"/><circle class="toque" cx="${p.x}" cy="${Y(p.v)}" r="13" tabindex="0" data-accion="punto" data-valor="${esc(txt)}"><title>${esc(txt)}</title></circle>`;
    }
    const u = puntos[puntos.length - 1];
    const baja = puntos.length > 1 && puntos[puntos.length - 2].v > u.v && Y(u.v) < 112;
    g += `<text class="punto-valor" x="${u.x}" y="${Y(u.v) + (baja ? 18 : -10)}" text-anchor="middle">${u.v.toLocaleString('es-PE')}</text></svg>`;
    return h + g + `<p class="nota lectura" aria-live="polite">Toca un punto para ver el dato.</p></div>`;
  }

  function graficos(p) {
    const f = p.ficha;
    return `${grafico(f, 'Temperatura', '°C', p.registros, 'temp', v => v.toFixed(1))}
      ${grafico(f, 'Plaquetas', '/mm³', p.lab, 'plt', v => Math.round(v / 1000) + ' mil')}
      ${grafico(f, 'Hematocrito', '%', p.lab, 'hto', v => v.toFixed(0))}
      <p class="nota">Los gráficos solo muestran lo anotado. No indican si un valor es normal.</p>`;
  }

  /* La curva de temperatura sobre los 10 días de la cartilla. No marca fases por
     día ni ningún límite: solo lo anotado. */
  function curva(p, ahora) {
    const f = p.ficha, hoy = L.diaEnfermedad(f.inicio, ahora);
    if (hoy == null) return '';
    const W = 350, H = 170, paso = (W - 20) / 10;
    const x = d => 10 + paso * (d - 0.5);
    const puntos = L.porFecha(p.registros).filter(r => r.temp != null).map(r => {
      const d = L.diaEnfermedad(f.inicio, r.ts), t = new Date(r.ts);
      return { d, x: x(d) + ((t.getHours() + t.getMinutes() / 60) / 24 - 0.5) * paso * 0.8, v: r.temp };
    }).filter(q => q.d >= 1 && q.d <= 10);
    separar(puntos, x, paso * 0.9, 11);
    const bajo = Math.min(36.5, ...puntos.map(q => q.v)) - 0.3, alto = Math.max(39.5, ...puntos.map(q => q.v)) + 0.3;
    const y = v => 36 + (alto - v) / (alto - bajo) * 90;
    const grados = v => `${v.toFixed(1)}°`;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Temperatura por día de enfermedad">`;
    if (puntos.length) {
      const u = puntos[puntos.length - 1], primero = puntos[0];
      let d = `M${primero.x},${y(primero.v)}`;
      for (let i = 1; i < puntos.length; i++) {
        const a = puntos[i - 1], b = puntos[i], m = (a.x + b.x) / 2;
        d += `C${m},${y(a.v)} ${m},${y(b.v)} ${b.x},${y(b.v)}`;
      }
      g += `<path d="${d}" fill="none" stroke="${TRAZO}" stroke-width="4" stroke-linecap="round"/>`;
      g += puntos.slice(0, -1).map(q => `<circle cx="${q.x}" cy="${y(q.v)}" r="4" fill="#fbf6ec" stroke="${TRAZO}" stroke-width="2.5"/>`).join('');
      g += `<line x1="${u.x}" x2="${u.x}" y1="${y(u.v) + 12}" y2="${H - 26}" stroke="#1c3a2c" stroke-width="1.5" stroke-dasharray="2 4"/>
        <circle cx="${u.x}" cy="${y(u.v)}" r="10" fill="#1c3a2c"/><circle cx="${u.x}" cy="${y(u.v)}" r="3.5" fill="#fbf6ec"/>`;
      const arriba = y(u.v) > 58;
      g += `<text class="valor-curva ultimo" x="${Math.min(Math.max(u.x, 28), W - 28)}" y="${y(u.v) + (arriba ? -17 : 30)}" text-anchor="middle">${grados(u.v)}</text>`;
      if (puntos.length > 1 && u.x - primero.x > 56) g += `<text class="valor-curva" x="${Math.max(primero.x, 18)}" y="${y(primero.v) - 11}" text-anchor="middle">${grados(primero.v)}</text>`;
    } else {
      g += `<text class="sin" x="${W / 2}" y="86" text-anchor="middle">Anota la temperatura para ver la curva.</text>`;
    }
    for (let n = 1; n <= 10; n++) g += `<text class="dia${n === hoy ? ' hoy-dia' : ''}" x="${x(n)}" y="${H - 6}" text-anchor="middle">${n}</text>`;
    return `<a class="curva" href="#resumen">${g}</svg></a>`;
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
        return { ...c, l: 'controles', t: `Preguntas de alarma: ${t}` };
      }),
      ...p.registros.map(r => ({ ...r, l: 'registros', t: [r.fiebre && (r.fiebre === 'si' ? 'con fiebre' : 'sin fiebre'), r.temp != null && `${r.temp} °C`, r.pulso != null && `pulso ${r.pulso}`, r.llenado != null && `llenado ${r.llenado} s`, r.pas != null && `PA ${r.pas}/${r.pad}`].filter(Boolean).join(', ') })),
      ...p.orina.map(o => ({ ...o, l: 'orina', t: `Orina: ${L.textoOrina(o)}` })),
      ...p.liquidos.map(x => ({ ...x, l: 'liquidos', t: `Líquido: ${x.ml} mL${x.sro ? ' · suero oral' : ''}` })),
      ...p.lab.map(l => ({ ...l, l: 'lab', t: 'Análisis: ' + textoLab(l) }))
    ].sort((a, b) => b.ts - a.ts);
  }

  function tablaCartilla(p, paraImprimir) {
    const f = p.ficha;
    const porDia = l => Array.from({ length: 10 }, (_, i) => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === i + 1));
    const R = porDia(p.registros), O = porDia(p.orina), Q = porDia(p.liquidos), Lb = porDia(p.lab), A = porDia(p.alarmas);
    const clase = d => ({ Febril: 'febril', 'Crítica': 'critica', 'Recuperación': 'recuperacion' }[L.faseCartilla(d)] || '');
    const fila = (nombre, datos, fn) => `<tr><td>${nombre}</td>${datos.map(dia => `<td>${dia.map(fn).filter(v => v !== '' && v != null && v !== false).map(esc).join('<br>')}</td>`).join('')}</tr>`;
    const val = (k, sufijo) => x => x[k] != null && x[k] !== '' ? `${x[k]}${sufijo || ''}` : '';
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? new Date(f.inicio + 'T12:00') : null;
    /* Lo que la tabla no puede ubicar (sin fecha de inicio, o fuera de los días
       1 a 10) va en una lista aparte, para que no se pierda. */
    const fuera = renglones(p).filter(x => {
      const d = L.diaEnfermedad(f.inicio, x.ts);
      return x.l !== 'controles' && !(d >= 1 && d <= 10);
    }).reverse();
    const resto = fuera.length ? `<div class="fuera"><p class="nota"><b>${inicio ? 'Anotaciones fuera de los días 1 a 10' : 'Sin fecha de inicio de síntomas: estas anotaciones no tienen día'}</b></p>
      <ul>${fuera.map(x => `<li><span>${fechaCorta(x.ts)} ${L.horaLocal(x.ts)}</span> <span>${esc(x.t)}</span></li>`).join('')}</ul></div>` : '';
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
      </table></div>${resto}<p class="nota nota-fases">La fase crítica se relaciona con la desaparición de la fiebre y no ocurre necesariamente en días fijos.</p>`;
  }

  function anotaciones(p, accion, aviso) {
    const items = renglones(p);
    return `<div class="lista">${items.length ? items.map(x => `<div class="renglon"><span><strong>${esc(x.t)}</strong><small>${cuando(x.ts)}</small>${aviso ? aviso(x) : ''}</span>${accion ? accion(x) : ''}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }

  raiz.Vistas = { esc, fechaCorta, cuando, curva, graficos, tablaCartilla, anotaciones };
})(window);
