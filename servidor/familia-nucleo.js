/* Lo que hace el servidor con «Cuidar desde otro celular». Solo guarda sobres
   cifrados: la llave nunca llega aquí, así que no puede leer nombres ni datos de
   salud. Lo que sí sabe: que existe un vínculo, cuándo llegó el último envío y si
   ese envío traía un aviso urgente (no cuál).

   `almacen` ({ datos: { salas }, guardar() }) y `frenos` como en nucleo.js. Las
   notificaciones no se mandan aquí: quedan en `pedido.tocar`, y quien llama las
   manda cuando ya todo está guardado. */
'use strict';
const N = require('./nucleo.js');

const HORA = 3600000, DIA = 24 * HORA;
const CONSENTIMIENTO = 1; // versión del texto que acepta quien comparte
/* Días sin ningún envío para borrar todo. Provisional: lo decide el dueño de la
   app (FAMILIA_PLAZO_DIAS) y falta la revisión legal. */
const PLAZO_DIAS = 7;
const MAXIMO_SALAS = 100;
const MIRADORES = 3;
const SOBRE_MAXIMO = 30000;
const ENTRE_AVISOS = 10 * 60000;
const llave = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const codigoNuevo = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const idNuevo = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');

const sobre = c => {
  if (!c || typeof c.iv !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(c.iv) || typeof c.datos !== 'string' || !/^[A-Za-z0-9_-]{20,}$/.test(c.datos)) throw new N.Fallo(400, 'Faltan los datos.');
  if (c.datos.length > SOBRE_MAXIMO) throw new N.Fallo(413, 'Es demasiado grande.');
  return { iv: c.iv, datos: c.datos };
};

function crearFamilia({ almacen, frenos, destinoValido = () => false, plazoDias = PLAZO_DIAS, ahora = Date.now, estado = {} }) {
  const { datos } = almacen;
  const plazo = (Number.isInteger(plazoDias) && plazoDias >= 1 && plazoDias <= 60 ? plazoDias : PLAZO_DIAS);
  const frenar = async marca => { if (await frenos.bloqueado(marca)) throw new N.Fallo(429, 'Demasiados intentos. Espera unos minutos.'); };
  const falla = async (marca, estadoHttp, mensaje) => { await frenos.sumar(marca); return new N.Fallo(estadoHttp, mensaje); };
  const portador = auth => {
    const t = (/^Bearer (.+)$/.exec(auth || '') || [])[1] || '';
    return N.CLAVE_VALIDA.test(t) ? t : '';
  };

  /* Se borra lo vencido y lo que ya nadie puede mirar. */
  const vigente = s => s.enviado > ahora() - plazo * DIA && (s.miradores.length > 0 || (!!s.codigoHash && s.codigoVence > ahora()));
  const caducar = async () => {
    const antes = datos.salas.length;
    for (let i = datos.salas.length - 1; i >= 0; i--) if (!vigente(datos.salas[i])) datos.salas.splice(i, 1);
    if (datos.salas.length !== antes) await almacen.guardar();
  };

  const dueno = async (auth, quien) => {
    const t = portador(auth), h = t && await N.huella(t);
    const s = h && datos.salas.find(x => x.duenoHash === h);
    if (s) return s;
    await frenar('fam llave ' + quien);
    throw await falla('fam llave ' + quien, 401, 'Ya no se está compartiendo.');
  };
  const mirador = async (auth, quien) => {
    const t = portador(auth), h = t && await N.huella(t);
    for (const s of datos.salas) {
      const m = h && s.miradores.find(x => x.tokenHash === h);
      if (m) return { s, m };
    }
    await frenar('fam llave ' + quien);
    throw await falla('fam llave ' + quien, 401, 'Dejaron de compartir contigo.');
  };
  /* Crear salas e invitaciones también se frena, para que nadie llene los cupos. */
  const contar = async quien => { await frenar('fam crear ' + quien); await frenos.sumar('fam crear ' + quien); };
  const darCodigo = async s => {
    const codigo = codigoNuevo();
    s.codigoHash = await N.huella(codigo);
    s.codigoVence = ahora() + DIA;
    return { codigo, vence: s.codigoVence };
  };
  const situacion = s => ({ miradores: s.miradores.length, conAvisos: s.miradores.filter(m => m.destino).length, esperaCodigo: !!s.codigoHash && s.codigoVence > ahora(), plazoDias: plazo });

  return async function api(pedido) {
    const { metodo: m, ruta, cuerpo = {}, auth, quien } = pedido;
    pedido.tocar = [];
    if (ruta === '/api/familia/estado' && m === 'GET') return { familia: true, plazoDias: plazo, ...estado };
    await caducar();

    if (ruta === '/api/familia' && m === 'POST') {
      if (cuerpo.acepta !== true) throw new N.Fallo(400, 'Falta aceptar.');
      const c = sobre(cuerpo);
      await contar(quien);
      if (datos.salas.length >= MAXIMO_SALAS) throw new N.Fallo(409, 'No hay lugar por ahora. Inténtalo otro día.');
      const token = llave();
      const s = { id: idNuevo(), duenoHash: await N.huella(token), consentimiento: { fecha: ahora(), version: CONSENTIMIENTO }, miradores: [], ...c, enviado: ahora() };
      const invitacion = await darCodigo(s);
      datos.salas.push(s);
      await almacen.guardar();
      return { token, ...invitacion, plazoDias: plazo };
    }
    if (ruta === '/api/familia' && m === 'GET') return situacion(await dueno(auth, quien));
    if (ruta === '/api/familia' && m === 'DELETE') {
      const s = await dueno(auth, quien);
      datos.salas.splice(datos.salas.indexOf(s), 1);
      await almacen.guardar();
      return {};
    }
    if (ruta === '/api/familia/invitar' && m === 'POST') {
      const s = await dueno(auth, quien);
      if (s.miradores.length >= MIRADORES) throw new N.Fallo(409, `Ya miran ${MIRADORES} personas. Para cambiarlas, deja de compartir y empieza otra vez.`);
      await contar(quien);
      const invitacion = await darCodigo(s);
      await almacen.guardar();
      return invitacion;
    }
    if (ruta === '/api/familia/datos' && m === 'PUT') {
      const s = await dueno(auth, quien);
      Object.assign(s, sobre(cuerpo), { enviado: ahora() });
      const avisados = cuerpo.urgente === true ? s.miradores.filter(x => x.destino && !(x.avisado > ahora() - ENTRE_AVISOS)) : [];
      for (const x of avisados) x.avisado = ahora();
      await almacen.guardar();
      pedido.tocar = avisados.map(x => x.destino);
      return { enviado: s.enviado, ...situacion(s) };
    }

    if (ruta === '/api/familia/unirse' && m === 'POST') {
      const codigo = String(cuerpo.codigo || '');
      await frenar('fam codigo ' + quien);
      const h = /^[A-Za-z0-9_-]{22}$/.test(codigo) && await N.huella(codigo);
      const s = h && datos.salas.find(x => x.codigoHash === h && x.codigoVence > ahora());
      if (!s || s.miradores.length >= MIRADORES) throw await falla('fam codigo ' + quien, 404, 'La invitación ya se usó o venció. Pide otra.');
      const token = llave();
      s.miradores.push({ tokenHash: await N.huella(token), desde: ahora() });
      delete s.codigoHash; delete s.codigoVence; // sirve una sola vez
      await almacen.guardar();
      return { token };
    }
    if (ruta === '/api/familia/mirar' && m === 'GET') {
      const { s } = await mirador(auth, quien);
      return { iv: s.iv, datos: s.datos, enviado: s.enviado };
    }
    if (ruta === '/api/familia/mirar' && m === 'DELETE') {
      const { s, m: yo } = await mirador(auth, quien);
      s.miradores.splice(s.miradores.indexOf(yo), 1);
      await almacen.guardar();
      await caducar();
      return {};
    }
    if (ruta === '/api/familia/avisos' && (m === 'PUT' || m === 'DELETE')) {
      const { m: yo } = await mirador(auth, quien);
      if (m === 'DELETE') delete yo.destino;
      else {
        if (!destinoValido(cuerpo.destino)) throw new N.Fallo(400, 'Este navegador no puede recibir avisos.');
        yo.destino = cuerpo.destino;
      }
      await almacen.guardar();
      return {};
    }
    throw new N.Fallo(404, 'No existe.');
  };
}

/* El servicio de notificaciones dice que esa dirección ya no existe. */
const olvidar = (salas, destinos) => {
  for (const s of salas) for (const m of s.miradores) if (destinos.includes(m.destino)) delete m.destino;
};

module.exports = { crearFamilia, olvidar, CONSENTIMIENTO, PLAZO_DIAS, MAXIMO_SALAS, MIRADORES, SOBRE_MAXIMO, ENTRE_AVISOS };
