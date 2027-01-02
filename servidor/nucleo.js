/* Lo que hace el consultorio con lo que cada paciente decide compartir. Lo usan el
   servidor de pruebas en Node (servidor.js) y la versión de Cloudflare
   (consultorio.mjs), para que las reglas sean las mismas.

   Recibe un `almacen` ({ datos, guardar() }), unos `frenos` de intentos errados
   ({ bloqueado(marca), sumar(marca) }) y un `registro` de accesos ({ anotar(e),
   reciente(e, desde), leer(n), purgar(antes) }). Solo usa funciones web.

   `claveMedico` es la clave del dueño de la app: crea y anula las cuentas y lee el
   registro, pero no ve pacientes. Cada médico entra con la clave de su cuenta. */
'use strict';
const D = require('../public/datos.js');
const L = require('../public/logica.js');
const { inventados } = require('../public/inventados.js');

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
const DIA = 86400000;
const MAXIMO = 500000; // bytes por envío
const MAXIMO_PACIENTES = 100;
const CONSENTIMIENTO = 4; // versión del texto que acepta el paciente
/* Plazos. Los dos están pendientes de revisión legal: si la ficha contara como
   historia clínica, la ley podría pedir guardarla mucho más. */
const PLAZO_DIAS = 30; // sin nada nuevo en una ficha, se borra (app.js lo dice al paciente)
const REGISTRO_DIAS = 365; // cuánto se guarda el registro de accesos
const MAXIMO_CUENTAS = 50;
const REPETIDO = 10 * 60000; // la misma vista no se anota dos veces en este rato
/* Lo que cabe en la cabecera Authorization: una clave fuera de esto nunca entraría. */
const CLAVE_VALIDA = /^[A-Za-z0-9_.~+/=-]{16,200}$/;

const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
const huella = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))));
/* Compara dos claves sin que el tiempo de respuesta delate cuánto se parecen. */
const igual = async (a, b) => {
  const x = await huella(a), y = await huella(b);
  let distinto = 0;
  for (let i = 0; i < x.length; i++) distinto |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return distinto === 0;
};
const azar = n => crypto.getRandomValues(new Uint8Array(n));
const codigoNuevo = () => Array.from(azar(8), x => LETRAS[x % LETRAS.length]).join(''); // 32 letras: sin sesgo
const llaveNueva = () => btoa(String.fromCharCode(...azar(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const limpiarCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

class Fallo extends Error { constructor(estado, mensaje) { super(mensaje); this.estado = estado; } }

/* Frenos en memoria: 20 intentos errados en 10 minutos cierran esa puerta un rato. */
const VENTANA = 10 * 60000, INTENTOS = 20;
function frenosEnMemoria(ahora) {
  const fallos = new Map();
  return {
    bloqueado(marca) {
      const f = fallos.get(marca);
      return !!f && ahora() - f.desde < VENTANA && f.n >= INTENTOS;
    },
    sumar(marca) {
      for (const [k, v] of fallos) if (ahora() - v.desde >= VENTANA) fallos.delete(k); // lo viejo no se acumula
      const f = fallos.get(marca) || { desde: ahora(), n: 0 };
      f.n++; fallos.set(marca, f);
    }
  };
}

/* Registro de accesos guardado junto con los datos (servidor de pruebas). */
function registroEnDatos(almacen) {
  const lista = () => almacen.datos.registro || (almacen.datos.registro = []);
  return {
    async anotar(e) { lista().push(e); lista().splice(0, lista().length - 5000); await almacen.guardar(); },
    async reciente(e, desde) { return lista().some(x => x.ts > desde && x.cuenta === e.cuenta && x.accion === e.accion && x.objeto === e.objeto); },
    async leer(n) { return lista().slice(-n).reverse(); },
    async purgar(antes) {
      const quedan = lista().filter(x => x.ts >= antes);
      if (quedan.length === lista().length) return;
      almacen.datos.registro = quedan;
      await almacen.guardar();
    }
  };
}

/* La última vez que pasó algo en la ficha. Mirarla no cuenta. */
const ultimaVez = p => Math.max(p.creado || 0, p.vinculado || 0, p.enviado || 0, p.cerrado || 0, p.dejo || 0, p.codigoVence ? p.codigoVence - DIA : 0,
  ...(p.torniquetes || []).map(t => t.ts), ...(p.resoluciones || []).map(r => r.ts));

/* Solo entra al almacén lo que la app sabe leer. */
const limpiarDatos = x => {
  /* Un envío sin datos no puede borrar lo que ya había. */
  if (!x || typeof x !== 'object' || !x.ficha || typeof x.ficha !== 'object') throw new Fallo(400, 'Faltan los datos.');
  const { vinculo, ...p } = D.limpiarPaciente(x);
  return p;
};

function crearNucleo({ claveMedico, consultorio = 'Consultorio de prueba', almacen, frenos, registro = registroEnDatos(almacen), ahora = Date.now, prueba = false, estado = {} }) {
  const conClave = !!claveMedico && CLAVE_VALIDA.test(claveMedico);
  const { datos } = almacen;
  if (!datos.cuentas) datos.cuentas = [];
  const anotar = (cuenta, accion, objeto = '') => registro.anotar({ ts: ahora(), cuenta, accion, objeto });
  const anotarUnaVez = async (cuenta, accion, objeto = '') => {
    if (!(await registro.reciente({ cuenta, accion, objeto }, ahora() - REPETIDO))) await anotar(cuenta, accion, objeto);
  };

  const falla = async (marca, estadoHttp, mensaje) => { await frenos.sumar(marca); return new Fallo(estadoHttp, mensaje); };
  const frenar = async (marca) => { if (await frenos.bloqueado(marca)) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.'); };
  const portador = auth => {
    const t = (/^Bearer (.+)$/.exec(auth || '') || [])[1] || '';
    return CLAVE_VALIDA.test(t) ? t : '';
  };
  /* Quién es el que llama: el dueño o un médico con su cuenta. */
  const quienEntra = async (auth, quien) => {
    if (!conClave) throw new Fallo(503, 'Falta poner la clave del panel.');
    /* Cada puerta cuenta sus intentos: los errados en una no cierran las otras. */
    await frenar('medico ' + quien);
    const t = portador(auth);
    if (t && await igual(t, claveMedico)) return { rol: 'dueno', id: 'dueno', nombre: 'Dueño de la app' };
    const h = t && await huella(t);
    const c = h && datos.cuentas.find(x => !x.baja && x.claveHash === h);
    if (c) return { rol: 'medico', id: c.id, nombre: c.nombre };
    if (t) await anotarUnaVez('', 'clave errada');
    throw await falla('medico ' + quien, 401, 'La clave no es correcta.');
  };
  const miPaciente = async (auth, quien) => {
    const t = portador(auth);
    const h = t && await huella(t);
    const p = h && datos.pacientes.find(x => x.tokenHash === h);
    if (p) return p;
    await frenar('mi ' + quien);
    throw await falla('mi ' + quien, 401, 'Este celular ya no está vinculado.');
  };
  const porCodigo = async (codigo, quien) => {
    await frenar('codigo ' + quien);
    const h = await huella(limpiarCodigo(codigo));
    const p = datos.pacientes.find(x => x.codigoHash === h && x.codigoVence > ahora());
    if (!p) throw await falla('codigo ' + quien, 404, 'El código no existe o ya venció. Pide uno nuevo a tu médico.');
    return p;
  };
  const darCodigo = async p => {
    const codigo = codigoNuevo();
    p.codigoHash = await huella(codigo);
    p.codigoVence = ahora() + DIA;
    return { id: p.id, codigo, vence: p.codigoVence };
  };
  const paraMedico = p => ({
    id: p.id, nombre: p.nombre, creado: p.creado, vinculado: p.vinculado || null, enviado: p.enviado || null,
    cerrado: p.cerrado || null, dejo: p.dejo || null, datos: p.datos || null,
    resueltas: p.resueltas || [], resoluciones: p.resoluciones || [],
    esperaCodigo: !!p.codigoHash && p.codigoVence > ahora(), torniquetes: p.torniquetes || [],
    alta: nombreCuenta(p.alta), borraEl: ultimaVez(p) + PLAZO_DIAS * DIA
  });
  const nombreCuenta = id => (datos.cuentas.find(c => c.id === id) || {}).nombre || '';
  /* Lo vencido se borra antes de atender cualquier pedido: nunca llega a verse. */
  const caducar = async () => {
    const limite = ahora() - PLAZO_DIAS * DIA;
    const vencidos = datos.pacientes.filter(p => ultimaVez(p) < limite);
    if (vencidos.length) {
      for (const p of vencidos) datos.pacientes.splice(datos.pacientes.indexOf(p), 1);
      await almacen.guardar();
      for (const p of vencidos) await anotar('sistema', 'borrado por plazo', p.id);
    }
    await registro.purgar(ahora() - REGISTRO_DIAS * DIA);
  };

  /* ---------- Lo del dueño: cuentas y registro ---------- */
  const darClave = async c => {
    const clave = llaveNueva();
    c.claveHash = await huella(clave);
    return { id: c.id, nombre: c.nombre, clave }; // se entrega una sola vez
  };
  async function deDueno(m, ruta, cuerpo) {
    if (ruta === '/api/medico/cuentas' && m === 'GET') {
      const nombre = x => x.cuenta === 'sistema' ? 'La app' : x.cuenta === 'dueno' ? 'Dueño de la app' : nombreCuenta(x.cuenta) || 'Alguien sin cuenta';
      const sobre = id => !id ? '' : (datos.pacientes.find(p => p.id === id) || {}).nombre || nombreCuenta(id) || 'una ficha ya borrada';
      return {
        cuentas: datos.cuentas.map(({ id, nombre, creada, baja }) => ({ id, nombre, creada, baja: baja || null })),
        registro: (await registro.leer(200)).map(x => ({ ts: x.ts, quien: nombre(x), accion: x.accion, sobre: sobre(x.objeto) }))
      };
    }
    if (ruta === '/api/medico/cuentas' && m === 'POST') {
      const nombre = String(cuerpo.nombre || '').trim().slice(0, 80);
      if (!nombre) throw new Fallo(400, 'Escribe el nombre del médico.');
      if (datos.cuentas.some(c => !c.baja && c.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'))) throw new Fallo(409, 'Ya hay una cuenta con ese nombre.');
      if (datos.cuentas.length >= MAXIMO_CUENTAS) throw new Fallo(409, 'Hay demasiadas cuentas.');
      const c = { id: D.nuevoId(), nombre, creada: ahora() };
      datos.cuentas.push(c);
      const r = await darClave(c);
      await almacen.guardar();
      await anotar('dueno', 'creó la cuenta', c.id);
      return r;
    }
    const x = /^\/api\/medico\/cuentas\/([A-Za-z0-9_-]{1,40})(\/clave)?$/.exec(ruta);
    if (x) {
      const c = datos.cuentas.find(y => y.id === x[1] && !y.baja);
      if (!c) throw new Fallo(404, 'Esa cuenta no existe o ya está anulada.');
      if (x[2] && m === 'POST') {
        const r = await darClave(c);
        await almacen.guardar();
        await anotar('dueno', 'cambió la clave', c.id);
        return r;
      }
      if (!x[2] && m === 'DELETE') {
        /* Queda el nombre, para que el registro siga diciendo quién fue. */
        c.baja = ahora();
        delete c.claveHash;
        await almacen.guardar();
        await anotar('dueno', 'anuló la cuenta', c.id);
        return {};
      }
    }
    throw new Fallo(403, 'Esta clave es del dueño: solo maneja las cuentas. Para ver pacientes, entra con la clave de un médico.');
  }
  const buscar = id => {
    const p = datos.pacientes.find(x => x.id === id);
    if (!p) throw new Fallo(404, 'Ese paciente no existe.');
    return p;
  };
  const hayLugar = () => { if (datos.pacientes.length >= MAXIMO_PACIENTES) throw new Fallo(409, 'Hay demasiados pacientes. Borra alguno.'); };

  /* `pedido`: { metodo, ruta, cuerpo, auth, quien } */
  return async function api({ metodo: m, ruta, cuerpo = {}, auth, quien }) {
    if (ruta === '/api/estado' && m === 'GET') return { servidor: 'vigia-dengue', version: 1, prueba, ...estado };
    await caducar();

    if (ruta === '/api/invitacion' && m === 'POST') {
      const p = await porCodigo(cuerpo.codigo, quien);
      /* El nombre del alta, para que quien escanea vea si el código es suyo. */
      return { consultorio, nombre: p.nombre };
    }
    if (ruta === '/api/vincular' && m === 'POST') {
      const p = await porCodigo(cuerpo.codigo, quien);
      if (cuerpo.acepta !== true) throw new Fallo(400, 'Falta aceptar.');
      const enviados = limpiarDatos(cuerpo.datos); // antes de gastar el código
      const token = llaveNueva();
      p.tokenHash = await huella(token);
      delete p.codigoHash; delete p.codigoVence; delete p.dejo; delete p.cerrado;
      p.vinculado = ahora();
      p.consentimiento = { fecha: ahora(), version: CONSENTIMIENTO };
      p.datos = enviados;
      p.enviado = ahora();
      await almacen.guardar();
      return { token, consultorio };
    }
    if (ruta === '/api/mi' && m === 'PUT') {
      const p = await miPaciente(auth, quien);
      p.datos = limpiarDatos(cuerpo.datos);
      p.enviado = ahora();
      await almacen.guardar();
      return { enviado: p.enviado };
    }
    if (ruta === '/api/mi' && m === 'DELETE') {
      /* Retirar el consentimiento borra lo que envió el paciente. Quedan el alta
         y las pruebas que hizo el profesional, y la app lo dice. */
      const p = await miPaciente(auth, quien);
      delete p.tokenHash; delete p.datos; delete p.consentimiento; delete p.enviado;
      /* Las notas sobre sus avisos salen de lo que envió: se borran con ello. */
      delete p.resueltas; delete p.resoluciones;
      p.dejo = ahora();
      await almacen.guardar();
      return {};
    }

    if (ruta.startsWith('/api/medico/')) {
      const yo = await quienEntra(auth, quien);
      const sesion = { rol: yo.rol, nombre: yo.nombre, consultorio, prueba };
      if (ruta === '/api/medico/yo' && m === 'GET') return sesion;
      if (ruta === '/api/medico/entrar' && m === 'POST') { await anotar(yo.id, 'entró'); return sesion; }
      if (yo.rol === 'dueno') return deDueno(m, ruta, cuerpo);
      if (ruta.startsWith('/api/medico/cuentas')) throw new Fallo(403, 'Las cuentas las maneja el dueño de la app.');
      if (ruta === '/api/medico/pacientes' && m === 'GET') {
        await anotarUnaVez(yo.id, 'abrió la lista');
        return { consultorio, prueba, pacientes: datos.pacientes.map(paraMedico) };
      }
      if (ruta === '/api/medico/pacientes' && m === 'POST') {
        const nombre = String(cuerpo.nombre || '').trim().slice(0, 80);
        if (!nombre) throw new Fallo(400, 'Escribe el nombre del paciente.');
        hayLugar();
        const p = { id: D.nuevoId(), nombre, creado: ahora(), alta: yo.id };
        datos.pacientes.push(p);
        const r = await darCodigo(p);
        await almacen.guardar();
        await anotar(yo.id, 'registró al paciente', p.id);
        return r;
      }
      if (ruta === '/api/medico/ejemplos' && m === 'POST' && prueba) {
        /* Volver a pedirlos los renueva, para que sus horas sean de hoy. Solo se
           cambian los inventados que nadie vinculó a un celular. */
        const nuevos = inventados(ahora());
        const nombres = new Set(nuevos.map(p => p.nombre));
        for (let i = datos.pacientes.length - 1; i >= 0; i--) {
          const p = datos.pacientes[i];
          if (nombres.has(p.nombre) && !p.tokenHash) datos.pacientes.splice(i, 1);
        }
        const ya = new Set(datos.pacientes.map(p => p.nombre));
        const faltan = nuevos.filter(p => !ya.has(p.nombre));
        if (datos.pacientes.length + faltan.length > MAXIMO_PACIENTES) throw new Fallo(409, 'Hay demasiados pacientes. Borra alguno.');
        datos.pacientes.push(...faltan);
        await almacen.guardar();
        await anotar(yo.id, 'cargó pacientes inventados');
        return { agregados: faltan.length };
      }
      const r = /^\/api\/medico\/pacientes\/([A-Za-z0-9_-]{1,40})(\/codigo|\/cerrar|\/torniquete|\/resolver|\/visto)?$/.exec(ruta);
      if (r) {
        const p = buscar(r[1]);
        if (p.cerrado && (r[2] === '/codigo' || r[2] === '/torniquete')) throw new Fallo(409, 'Ese seguimiento está cerrado.');
        if (r[2] === '/visto' && m === 'POST') {
          /* El panel avisa cuando se abre una ficha o se sacan sus datos. */
          if (cuerpo.que === 'descarga') await anotar(yo.id, 'descargó o copió los datos', p.id);
          else await anotarUnaVez(yo.id, 'abrió la ficha', p.id);
          return {};
        }
        if (r[2] === '/codigo' && m === 'POST') {
          const c = await darCodigo(p);
          await almacen.guardar();
          await anotar(yo.id, 'creó un código nuevo', p.id);
          return c;
        }
        if (r[2] === '/torniquete' && m === 'POST') {
          /* Prueba del torniquete: la anota el profesional. */
          const t = L.torniquete(cuerpo.pas, cuerpo.pad, cuerpo.petequias);
          if (!t) throw new Fallo(400, 'Revisa la presión y el número de petequias.');
          p.torniquetes = [...(p.torniquetes || []), { ts: ahora(), por: yo.nombre, ...t }].slice(-20);
          await almacen.guardar();
          await anotar(yo.id, 'anotó un torniquete', p.id);
          return t;
        }
        if (r[2] === '/resolver' && m === 'POST') {
          /* El médico anota que ya evaluó: esos avisos dejan de subir al paciente.
             Lo que llegue después vuelve a avisar. */
          const nota = String(cuerpo.nota || '').trim().slice(0, 300);
          if (!nota) throw new Fallo(400, 'Escribe qué encontraste o qué indicaste.');
          const claves = (Array.isArray(cuerpo.claves) ? cuerpo.claves : []).filter(k => typeof k === 'string' && k.length <= 120).slice(0, 200);
          if (!claves.length) throw new Fallo(400, 'No hay avisos que resolver.');
          p.resueltas = [...new Set([...(p.resueltas || []), ...claves])].slice(-1000);
          p.resoluciones = [...(p.resoluciones || []), { ts: ahora(), nota, por: yo.nombre }].slice(-30);
          await almacen.guardar();
          await anotar(yo.id, 'dio avisos por resueltos', p.id);
          return {};
        }
        if (r[2] === '/cerrar' && m === 'POST') {
          /* Pasa al historial y deja de recibir. */
          p.cerrado = ahora();
          delete p.tokenHash; delete p.codigoHash; delete p.codigoVence;
          await almacen.guardar();
          await anotar(yo.id, 'cerró el seguimiento', p.id);
          return {};
        }
        if (!r[2] && m === 'DELETE') {
          datos.pacientes.splice(datos.pacientes.indexOf(p), 1);
          await almacen.guardar();
          await anotar(yo.id, 'borró la ficha', p.id);
          return {};
        }
      }
    }
    throw new Fallo(404, 'No existe.');
  };
}

module.exports = { MAXIMO_PACIENTES, MAXIMO_CUENTAS, PLAZO_DIAS, REGISTRO_DIAS, crearNucleo, frenosEnMemoria, inventados, huella, Fallo, CLAVE_VALIDA, MAXIMO, VENTANA, INTENTOS };
