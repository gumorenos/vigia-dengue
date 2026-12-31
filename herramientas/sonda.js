'use strict';
const fs = require('node:fs');
const R = require('node:fs').readFileSync('public/app.js', 'utf8').match(/TABLERO_CAMAS = '([^']+)'/)[1];
(async () => {
  const k = JSON.parse(Buffer.from(new URL(R).searchParams.get('r'), 'base64')).k;
  const html = await (await fetch(R, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
  const cluster = /resolvedClusterUri\s*=\s*'([^']+)'/.exec(html)[1];
  const api = cluster.replace('-redirect', '-api').replace(/\/$/, '');
  const h = { 'X-PowerBI-ResourceKey': k, Accept: 'application/json', ActivityId: crypto.randomUUID(), RequestId: crypto.randomUUID() };
  const r = await fetch(`${api}/public/reports/${k}/modelsAndExploration?preferReadOnlySession=true`, { headers: h });
  const m = await r.json();
  const j = t => { try { return JSON.parse(t); } catch (e) { return t; } };
  const x = m.exploration || {};
  const out = { api, estado: r.status, modelos: (m.models || []).map(a => ({ id: a.id, dbName: a.dbName, LastRefreshTime: a.LastRefreshTime })), reporte: x.report && x.report.objectId, filtrosReporte: j(x.filters),
    paginas: (x.sections || []).map(s => ({ nombre: s.displayName, filtros: j(s.filters), visuales: (s.visualContainers || []).map(v => { const c = j(v.config).singleVisual || {}; return { tipo: c.visualType, consulta: c.prototypeQuery, orden: c.projections, filtros: j(v.filters) }; }).filter(v => v.consulta) })) };
  fs.writeFileSync('sonda.json', JSON.stringify(out, null, 1));
})().catch(e => { fs.writeFileSync('sonda.json', String(e.stack || e)); });
