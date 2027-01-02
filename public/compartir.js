/* Envío de datos al consultorio, solo con permiso. Si la app se abre desde un
   servidor sin esta parte (por ejemplo un alojamiento de archivos), no hay envío. */
(function (raiz) {
  'use strict';
  const D = raiz.Datos;
  let haceFalta = null; // null: sin averiguar; true o false
  let estado = null; // lo que contestó el consultorio al preguntarle

  async function pedir(metodo, ruta, cuerpo, llave) {
    let r;
    try {
      r = await fetch(ruta, {
        method: metodo, cache: 'no-store',
        headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(llave ? { Authorization: 'Bearer ' + llave } : {}) },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
      });
    } catch (e) { throw Object.assign(new Error('No hay conexión con el consultorio. Inténtalo de nuevo.'), { sinRed: true }); }
    let x = null;
    try { x = await r.json(); } catch (e) { /* no es el servidor de Vigía */ }
    if (!r.ok || !x) throw Object.assign(new Error((x && x.error) || 'El consultorio no respondió bien.'), { estado: r.status });
    return x;
  }

  async function hayServidor() {
    if (haceFalta !== null) return haceFalta;
    try { estado = await pedir('GET', 'api/estado'); haceFalta = estado.servidor === 'vigia-dengue'; }
    catch (e) { if (e.sinRed || e.estado >= 500) return false; haceFalta = false; } // una caída no es un "no hay"
    return haceFalta;
  }

  /* Lo que se envía: el paciente sin la llave del vínculo. */
  /* La fecha de nacimiento no se manda: basta con la edad ya calculada. */
  const datosDe = p => { const { vinculo, familia, ...resto } = D.limpiarPaciente(p); const { nacimiento, ...ficha } = resto.ficha; return { ...resto, ficha }; };

  /* Un consultorio de prueba: solo datos inventados. */
  const deprueba = () => !!(estado && estado.prueba);
  /* Por qué no abre el consultorio: 'clave', 'responsable' o '' si abre. */
  const cerrado = () => (estado && estado.falta) || '';

  raiz.Compartir = { pedir, hayServidor, datosDe, deprueba, cerrado };
})(window);
