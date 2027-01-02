/* Cuidar desde otro celular. El celular del paciente arma un resumen corto, lo
   cifra aquí mismo y lo manda; el del familiar lo baja y lo abre. La llave va en
   la parte del enlace que está después de «#», que el navegador nunca envía: el
   servidor guarda el resumen pero no lo puede leer.
   Sin pantalla: se prueba con `node --test pruebas/`. */
(function (raiz) {
  'use strict';
  const nodo = typeof module !== 'undefined' && module.exports;
  const L = nodo ? require('./logica.js') : raiz.Logica;
  const P = nodo ? require('./provisional.js') : raiz.Provisional;

  const HORA = 3600000;
  const RECIENTE = 48 * HORA;
  const RELLENO = 2048; // el tamaño del envío no delata cuánto se anotó

  /* Solo lo que la familia necesita para acompañar. Sin teléfono, edad, peso,
     enfermedades ni ubicación. */
  function resumen(p, ahora) {
    const ficha = p.ficha || {};
    const hasta = x => L.yaPaso(x, ahora);
    const lista = n => L.porFecha(p[n] || []).filter(hasta);
    const recientes = n => lista(n).filter(x => ahora - x.ts <= RECIENTE);
    const alarmas = L.senales(p).filter(hasta).map(a => ({ texto: L.textoSenal(a), ts: a.ts }));
    for (const a of [...L.avisosGraves(p, ahora), ...P.avisos(p, ahora).filter(x => x.nivel === 'rojo')]) alarmas.push({ texto: a.titulo });
    for (const a of P.anteriores(p, ahora)) alarmas.push({ texto: a.texto, ts: a.ts });
    const orina = L.avisoOrina(p, ahora);
    if (orina && orina.tipo === 'cero' && orina.confirmado) alarmas.push({ texto: 'Anotó 0 mL de orina' });
    if (L.ictericia(ficha.exposicion)) alarmas.push({ texto: 'Anotó piel u ojos amarillos' });
    const liquidos = L.liquidosDelDia(p, ahora);
    const ultima = lista('orina').pop();
    const tomas = lista('liquidos');
    const todas = ['registros', 'orina', 'liquidos', 'vomitos', 'remedios', 'controles', 'alarmas'].flatMap(n => lista(n).map(x => x.ts));
    return {
      v: 1,
      nombre: ficha.nombre || '',
      armado: ahora,
      alarmas,
      temperaturas: recientes('registros').filter(r => r.temp != null || r.fiebre).slice(-3).reverse()
        .map(r => ({ ts: r.ts, ...(r.temp != null ? { temp: r.temp } : {}), ...(r.fiebre ? { fiebre: r.fiebre } : {}) })),
      liquidos: { dia: L.fechaLocal(ahora), total: liquidos.total, meta: liquidos.meta, ultimo: tomas.length ? tomas[tomas.length - 1].ts : null },
      orina: ultima ? { ts: ultima.ts, ml: ultima.ml == null ? null : ultima.ml, nose: ultima.nose === true } : null,
      vomitos: { ...L.vomitosRecientes(p, ahora) },
      remedios: recientes('remedios').slice(-8).reverse().map(r => ({ ts: r.ts, nombre: r.nombre, ...(r.mg ? { mg: r.mg } : {}) })),
      ultimoDato: todas.length ? Math.max(...todas) : null
    };
  }

  /* Lo que identifica a cada señal, para avisar solo cuando aparece una nueva. */
  const marcas = r => r.alarmas.map(a => a.texto + '|' + (a.ts || ''));

  const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytes = t => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const nuevaLlave = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
  const importar = (llave, uso) => crypto.subtle.importKey('raw', bytes(llave), 'AES-GCM', false, [uso]);

  async function cifrar(llave, objeto) {
    const claro = new TextEncoder().encode(JSON.stringify(objeto));
    const lleno = new Uint8Array(Math.ceil((claro.length + 1) / RELLENO) * RELLENO).fill(32); // espacios: el JSON se lee igual
    lleno.set(claro);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importar(llave, 'encrypt'), lleno);
    return { iv: b64u(iv), datos: b64u(datos) };
  }
  async function descifrar(llave, sobre) {
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(sobre.iv) }, await importar(llave, 'decrypt'), bytes(sobre.datos));
    return JSON.parse(new TextDecoder().decode(claro));
  }

  const enlace = (base, codigo, llave) => `${base.split('#')[0]}#familia=${codigo}.${llave}`;
  /* Sirve el enlace entero o solo lo que va desde «#». */
  function leerEnlace(texto) {
    const m = /#familia=([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(String(texto || ''));
    return m ? { codigo: m[1], llave: m[2] } : null;
  }

  const api = { resumen, marcas, nuevaLlave, cifrar, descifrar, enlace, leerEnlace };
  if (nodo) module.exports = api;
  else raiz.Familia = api;
})(typeof window !== 'undefined' ? window : globalThis);
