/* Gráficos, cartilla y lista de anotaciones de un paciente. Los usan la app y el
   panel del médico, para que los dos vean lo mismo. */
(function (raiz) {
  'use strict';
  const L = raiz.Logica;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fechaCorta = ts => { const [, m, d] = L.fechaLocal(ts).split('-'); return `${d}/${m}`; };
  const cuando = ts => (L.fechaLocal(ts) === L.fechaLocal(Date.now()) ? 'hoy' : fechaCorta(ts)) + ' ' + L.horaLocal(ts);

  function grafico(f, titulo, unidad, lista, clave, formato) {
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

  function graficos(p) {
    const f = p.ficha;
    return `${grafico(f, 'Temperatura', '°C', p.registros, 'temp', v => v.toFixed(1))}
      ${grafico(f, 'Plaquetas', '/mm³', p.lab, 'plt', v => Math.round(v / 1000) + ' mil')}
      ${grafico(f, 'Hematocrito', '%', p.lab, 'hto', v => v.toFixed(0))}
      <p class="nota">Los gráficos solo muestran lo anotado. No indican si un valor es normal.</p>`;
  }

  function tablaCartilla(p, paraImprimir) {
    const f = p.ficha;
    const porDia = l => Array.from({ length: 10 }, (_, i) => L.porFecha(l).filter(x => L.diaEnfermedad(f.inicio, x.ts) === i + 1));
    const R = porDia(p.registros), O = porDia(p.orina), Q = porDia(p.liquidos), Lb = porDia(p.lab), A = porDia(p.alarmas);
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

  function anotaciones(p, accion) {
    const items = [
      ...p.alarmas.map(a => ({ ...a, l: 'alarmas', t: `Alarma: ${L.nombreSigno(a.signo)}` })),
      ...p.controles.map(c => {
        const r = L.SIGNOS.map(s => c.respuestas[s.id]);
        const t = r.includes('si') ? 'con un Sí' : r.includes('nose') ? 'con dudas' : r.filter(v => v === 'no').length === 8 ? 'No a los 8 signos' : 'incompleto';
        return { ...c, l: 'controles', t: `Preguntas de alarma: ${t}` };
      }),
      ...p.registros.map(r => ({ ...r, l: 'registros', t: [r.fiebre && (r.fiebre === 'si' ? 'con fiebre' : 'sin fiebre'), r.temp != null && `${r.temp} °C`, r.pulso != null && `pulso ${r.pulso}`, r.llenado != null && `llenado ${r.llenado} s`, r.pas != null && `PA ${r.pas}/${r.pad}`].filter(Boolean).join(', ') })),
      ...p.orina.map(o => ({ ...o, l: 'orina', t: `Orina: ${L.textoOrina(o)}` })),
      ...p.liquidos.map(x => ({ ...x, l: 'liquidos', t: `Líquido: ${x.ml} mL` })),
      ...p.lab.map(l => ({ ...l, l: 'lab', t: 'Análisis: ' + [l.plt != null && `plaquetas ${l.plt}`, l.hto != null && `Hto ${l.hto}%`, l.leu != null && `leucocitos ${l.leu}`, l.ns1 && `NS1 ${l.ns1}`].filter(Boolean).join(', ') }))
    ].sort((a, b) => b.ts - a.ts);
    return `<div class="lista">${items.length ? items.map(x => `<div class="renglon"><span><strong>${esc(x.t)}</strong><small>${cuando(x.ts)}</small></span>${accion ? accion(x) : ''}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }

  raiz.Vistas = { esc, fechaCorta, cuando, graficos, tablaCartilla, anotaciones };
})(window);
