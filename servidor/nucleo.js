/* Lo que hace el consultorio con lo que cada paciente decide compartir. Lo usan el
   servidor de pruebas en Node (servidor.js) y la versión de Cloudflare
   (consultorio.mjs), para que las reglas sean las mismas.

   Recibe un `almacen` ({ datos, guardar() }) y unos `frenos` de intentos errados
   ({ bloqueado(marca), sumar(marca) }). Solo usa funciones web. */
'use strict';
const D = require('../public/datos.js');
const L = require('../public/logica.js');

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
const DIA = 86400000;
const MAXIMO = 500000; // bytes por envío
const MAXIMO_PACIENTES = 100;
const CONSENTIMIENTO = 2; // versión del texto que acepta el paciente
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

/* Solo entra al almacén lo que la app sabe leer. */
const limpiarDatos = x => {
  /* Un envío sin datos no puede borrar lo que ya había. */
  if (!x || typeof x !== 'object' || !x.ficha || typeof x.ficha !== 'object') throw new Fallo(400, 'Faltan los datos.');
  const { vinculo, ...p } = D.limpiarPaciente(x);
  return p;
};

/* Pacientes inventados para mirar el panel. */
function inventados(ahora) {
  const H = 3600000;
  /* Las horas del ejemplo son del Perú aunque el servidor esté en otro huso. */
  const desfase = (300 - new Date(ahora).getTimezoneOffset()) * 60000;
  const ejemplo = () => JSON.parse(JSON.stringify(L.ejemplo(ahora - desfase)), (k, v) => (k === 'ts' ? v + desfase : v));
  const caso = (nombre, cambios) => {
    const base = D.limpiarPaciente({ ...ejemplo(), id: D.nuevoId() });
    base.ficha.nombre = nombre;
    base.ejemplo = false;
    cambios(base);
    return { id: D.nuevoId(), nombre, creado: ahora - 4 * DIA, vinculado: ahora - 4 * DIA, enviado: ahora - H, consentimiento: { fecha: ahora - 4 * DIA, version: CONSENTIMIENTO }, datos: D.limpiarPaciente(base) };
  };
  return [
    /* Uno por cada grupo de la lista. */
    caso('Pedro (inventado)', p => { tranquilo(p); p.alarmas = [{ id: D.nuevoId(), ts: ahora - H, signo: 'respirar' }]; }),
    caso('Rosa (inventada)', p => { tranquilo(p); p.alarmas = [{ id: D.nuevoId(), ts: ahora - 2 * H, signo: 'sangrado' }]; }),
    caso('Julio (inventado)', p => { tranquilo(p); p.ficha.dm = true; }),
    caso('Carmen (inventada)', tranquilo),
    caso('Mario (inventado)', p => {
      tranquilo(p);
      for (const k of ['registros', 'orina', 'liquidos']) p[k] = p[k].map(x => ({ ...x, ts: x.ts - 30 * H }));
      p.atenciones = [];
    }),
    /* Recién registrada: todavía no anotó nada. */
    caso('Nora (inventada)', p => { tranquilo(p); for (const k of ['registros', 'orina', 'liquidos']) p[k] = []; })
  ];

  /* Sin señales, análisis ni riesgo, anotado hace poco. */
  function tranquilo(p) {
    Object.assign(p.ficha, { edad: 34, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, otro: '', inicio: L.fechaLocal(ahora - 24 * H) });
    p.registros = [{ id: D.nuevoId(), ts: ahora - 2 * H, temp: 37.8, fiebre: 'si' }];
    p.orina = [{ id: D.nuevoId(), ts: ahora - 2 * H, ml: 300, horas: 4, color: 'Amarillo claro' }];
    p.liquidos = [{ id: D.nuevoId(), ts: ahora - 3 * H, ml: 250 }];
    p.lab = []; p.alarmas = []; p.controles = []; p.atenciones = [];
  }
}

function crearNucleo({ claveMedico, consultorio = 'Consultorio de prueba', almacen, frenos, ahora = Date.now, prueba = false, estado = {} }) {
  const conClave = !!claveMedico && CLAVE_VALIDA.test(claveMedico);
  const { datos } = almacen;

  const falla = async (marca, estadoHttp, mensaje) => { await frenos.sumar(marca); return new Fallo(estadoHttp, mensaje); };
  const frenar = async (marca) => { if (await frenos.bloqueado(marca)) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.'); };
  const portador = auth => {
    const t = (/^Bearer (.+)$/.exec(auth || '') || [])[1] || '';
    return CLAVE_VALIDA.test(t) ? t : '';
  };
  const exigirMedico = async (auth, quien) => {
    if (!conClave) throw new Fallo(503, 'Falta poner la clave del panel.');
    /* Cada puerta cuenta sus intentos: los errados en una no cierran las otras. */
    await frenar('medico ' + quien);
    if (!(await igual(portador(auth), claveMedico))) throw await falla('medico ' + quien, 401, 'La clave no es correcta.');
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
    esperaCodigo: !!p.codigoHash && p.codigoVence > ahora(), torniquetes: p.torniquetes || []
  });
  const buscar = id => {
    const p = datos.pacientes.find(x => x.id === id);
    if (!p) throw new Fallo(404, 'Ese paciente no existe.');
    return p;
  };
  const hayLugar = () => { if (datos.pacientes.length >= MAXIMO_PACIENTES) throw new Fallo(409, 'Hay demasiados pacientes. Borra alguno.'); };

  /* `pedido`: { metodo, ruta, cuerpo, auth, quien } */
  return async function api({ metodo: m, ruta, cuerpo = {}, auth, quien }) {
    if (ruta === '/api/estado' && m === 'GET') return { servidor: 'vigia-dengue', version: 1, prueba, ...estado };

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
      p.dejo = ahora();
      await almacen.guardar();
      return {};
    }

    if (ruta.startsWith('/api/medico/')) {
      await exigirMedico(auth, quien);
      if (ruta === '/api/medico/pacientes' && m === 'GET') return { consultorio, prueba, pacientes: datos.pacientes.map(paraMedico) };
      if (ruta === '/api/medico/pacientes' && m === 'POST') {
        const nombre = String(cuerpo.nombre || '').trim().slice(0, 80);
        if (!nombre) throw new Fallo(400, 'Escribe el nombre del paciente.');
        hayLugar();
        const p = { id: D.nuevoId(), nombre, creado: ahora() };
        datos.pacientes.push(p);
        const r = await darCodigo(p);
        await almacen.guardar();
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
        return { agregados: faltan.length };
      }
      const r = /^\/api\/medico\/pacientes\/([A-Za-z0-9_-]{1,40})(\/codigo|\/cerrar|\/torniquete|\/resolver)?$/.exec(ruta);
      if (r) {
        const p = buscar(r[1]);
        if (p.cerrado && (r[2] === '/codigo' || r[2] === '/torniquete')) throw new Fallo(409, 'Ese seguimiento está cerrado.');
        if (r[2] === '/codigo' && m === 'POST') { const c = await darCodigo(p); await almacen.guardar(); return c; }
        if (r[2] === '/torniquete' && m === 'POST') {
          /* Prueba del torniquete: la anota el profesional. */
          const t = L.torniquete(cuerpo.pas, cuerpo.pad, cuerpo.petequias);
          if (!t) throw new Fallo(400, 'Revisa la presión y el número de petequias.');
          p.torniquetes = [...(p.torniquetes || []), { ts: ahora(), ...t }].slice(-20);
          await almacen.guardar();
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
          p.resoluciones = [...(p.resoluciones || []), { ts: ahora(), nota }].slice(-30);
          await almacen.guardar();
          return {};
        }
        if (r[2] === '/cerrar' && m === 'POST') {
          /* Pasa al historial y deja de recibir. */
          p.cerrado = ahora();
          delete p.tokenHash; delete p.codigoHash; delete p.codigoVence;
          await almacen.guardar();
          return {};
        }
        if (!r[2] && m === 'DELETE') {
          datos.pacientes.splice(datos.pacientes.indexOf(p), 1);
          await almacen.guardar();
          return {};
        }
      }
    }
    throw new Fallo(404, 'No existe.');
  };
}

module.exports = { crearNucleo, frenosEnMemoria, inventados, huella, Fallo, CLAVE_VALIDA, MAXIMO, VENTANA, INTENTOS };
