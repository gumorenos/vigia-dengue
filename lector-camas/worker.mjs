/* Lee del tablero público de dengue del Minsa las camas de cada establecimiento
   y las entrega a la app. Corre en Cloudflare Workers, con un horario (cron) y
   un espacio KV llamado CAMAS. No usa claves: entra por el mismo enlace público
   que cualquier persona. Cómo publicarlo: docs/datos-hospitales.md. */
const TABLERO = 'https://app.powerbi.com/view?r=eyJrIjoiODhjODhjN2ItMTFlYy00M2VjLWE2ZDAtNjAzODc1MzMwMmE1IiwidCI6Ijc5MDVjMWZjLTkzM2MtNDUyYS04YjgzLWIyZTU2NDU1ZDE2YSIsImMiOjl9';
const API = 'https://wabi-south-central-us-api.analysis.windows.net/public/reports/querydata?synchronous=true';
/* Identificadores del informe. Cambian si el Minsa publica un tablero nuevo. */
const MODELO = 11836017;
const DATOS = '79324d86-bbc4-4a43-81a9-9320e0991c9b';
const INFORME = '21f8a4e4-fd47-4020-9c9d-a7c44a621fde';
/* El tablero todavía usa el código antiguo del Hospital Regional de Ayacucho. */
const MISMO = { 3543: 35125 };
/* Cuántos días hacia atrás se busca el último reporte de cada establecimiento. */
const DIAS = 3;
const HORA = 3600e3;

const columna = (s, p) => ({ Column: { Expression: { SourceRef: { Source: s } }, Property: p }, Name: p });
const medida = p => ({ Measure: { Expression: { SourceRef: { Source: 'm' } }, Property: p }, Name: p });
const comparar = (tipo, izquierda, valor) => ({ Condition: { Comparison: { ComparisonKind: tipo, Left: izquierda, Right: { Literal: { Value: valor } } } } });

/* Una fila por establecimiento y día: código, fecha y las medidas pedidas. Las
   medidas son las mismas que usan las tablas del tablero. */
function cuerpo(medidas, conDatos, desde) {
  const seleccion = [columna('r', 'COL_COD_CAT_ESTABLECIMIENTO'), columna('c', 'Date'), ...medidas.map(medida)];
  return {
    version: '1.0.0', modelId: MODELO, cancelQueries: [],
    queries: [{
      QueryId: '', ApplicationContext: { DatasetId: DATOS, Sources: [{ ReportId: INFORME }] },
      Query: { Commands: [{ SemanticQueryDataShapeCommand: {
        Query: {
          Version: 2,
          From: [['r', 'RENIPRESS'], ['m', 'MEDIDAS'], ['c', 'Calendario']].map(([Name, Entity]) => ({ Name, Entity, Type: 0 })),
          Select: seleccion,
          Where: [comparar(2, columna('c', 'Date'), "datetime'" + desde + "T00:00:00'"), comparar(1, medida(conDatos), '0L')]
        },
        Binding: { Primary: { Groupings: [{ Projections: seleccion.map((_, i) => i) }] }, DataReduction: { DataVolume: 4, Primary: { Window: { Count: 5000 } } }, Version: 1 }
      } }] }
    }]
  };
}

/* La respuesta viene comprimida: R marca qué columnas repiten la fila anterior,
   Ø cuáles están vacías y los textos van aparte, en un diccionario. */
function decodificar(respuesta) {
  const datos = respuesta?.results?.[0]?.result?.data?.dsr?.DS?.[0];
  if (!datos?.PH || datos.IC === false) throw new Error('el tablero no entregó la tabla completa');
  let esquema, anterior = [];
  return (datos.PH[0].DM0 || []).map(fila => {
    if (fila.S) esquema = fila.S;
    const repite = fila.R || 0, vacio = fila['Ø'] || 0, valores = fila.C || [];
    let i = 0;
    anterior = esquema.map((s, n) => repite & (1 << n) ? anterior[n] : vacio & (1 << n) ? null : valores[i++]);
    return anterior.map((v, n) => esquema[n].DN && typeof v === 'number' ? datos.ValueDicts[esquema[n].DN][v] : v);
  });
}

/* El último reporte de cada establecimiento: {código: [libres, total, fecha]}. */
function ultimos(filas) {
  const out = {};
  for (const [quien, dia, total, ocupadas] of filas) {
    const numero = parseInt(quien, 10);
    /* Sin fecha o sin las camas ocupadas no se sabe cuántas hay libres: ese
       registro no cuenta (antes salían todas libres). */
    if (!numero || !(total > 0) || dia == null || ocupadas == null) continue;
    const codigo = MISMO[numero] || numero;
    const fecha = new Date(dia).toISOString().slice(0, 10);
    if (out[codigo] && out[codigo][2] >= fecha) continue;
    out[codigo] = [Math.min(total, Math.max(0, total - ocupadas)), total, fecha];
  }
  return out;
}

/* Si algo se ve raro, se conserva el dato anterior. */
function revisar(nuevo, anterior) {
  const hosp = Object.keys(nuevo.hosp).length, uviclin = Object.keys(nuevo.uviclin).length;
  if (hosp < 100 || uviclin < 40) throw new Error('muy pocos establecimientos: ' + hosp + ' y ' + uviclin);
  if (anterior?.corte && nuevo.corte < anterior.corte) throw new Error('el dato nuevo (' + nuevo.corte + ') es anterior al guardado (' + anterior.corte + ')');
  return nuevo;
}

async function pedir(medidas, conDatos, desde) {
  const clave = JSON.parse(atob(new URL(TABLERO).searchParams.get('r'))).k;
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'X-PowerBI-ResourceKey': clave, 'Content-Type': 'application/json', Accept: 'application/json', ActivityId: crypto.randomUUID(), RequestId: crypto.randomUUID() },
    body: JSON.stringify(cuerpo(medidas, conDatos, desde)),
    /* Si el tablero no contesta, se corta y se intenta en la siguiente hora. */
    signal: AbortSignal.timeout(20000)
  });
  if (!r.ok) throw new Error('el tablero respondió ' + r.status);
  return decodificar(await r.json());
}

async function leerTablero(ahora) {
  /* Lima va cinco horas detrás de UTC y no cambia de hora. */
  const desde = new Date(ahora - 5 * HORA - DIAS * 24 * HORA).toISOString().slice(0, 10);
  const hosp = ultimos(await pedir(['HOSP_OPE', 'HOSP_OCUP'], 'HOSP_OPE', desde));
  const uviclin = ultimos(await pedir(['UVICLIN_CAMAS_OFERTADASS', 'UVICLIN_CAMAS_OCUPADAS'], 'CONTEO_UVICLIN', desde));
  const corte = [...Object.values(hosp), ...Object.values(uviclin)].reduce((a, x) => x[2] > a ? x[2] : a, '');
  return { fuente: 'Tablero público de dengue del Minsa', leido: new Date(ahora).toISOString(), corte, hosp, uviclin };
}

async function actualizar(env, ahora = Date.now()) {
  await env.CAMAS.put('intento', String(ahora));
  const anterior = await env.CAMAS.get('camas', 'json');
  const nuevo = revisar(await leerTablero(ahora), anterior);
  await env.CAMAS.put('camas', JSON.stringify(nuevo));
  return nuevo;
}

const cabeceras = {
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=1800',
  'X-Content-Type-Options': 'nosniff'
};

export default {
  async scheduled(evento, env) {
    await actualizar(env);
  },
  async fetch(pedido, env, ctx) {
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') return new Response(null, { status: 405 });
    let dato = await env.CAMAS.get('camas', 'json');
    /* Por si el horario falla: un pedido con el dato viejo lo vuelve a leer,
       como mucho una vez por hora. */
    const ahora = Date.now();
    const viejo = !dato || ahora - Date.parse(dato.leido) > 14 * HORA;
    if (viejo && ahora - Number(await env.CAMAS.get('intento') || 0) > HORA) {
      const tarea = actualizar(env, ahora).catch(e => { console.error(e.message); return null; });
      if (dato) ctx.waitUntil(tarea);
      else dato = await tarea;
    }
    if (!dato) return new Response('{"error":"sin datos todavía"}', { status: 503, headers: { ...cabeceras, 'Cache-Control': 'no-store' } });
    return new Response(JSON.stringify(dato), { headers: cabeceras });
  },
  _interno: { cuerpo, decodificar, ultimos, revisar }
};
