/* Reporte anónimo para ver en qué distritos hay más dengue.
   Hoy solo está encendido en la dirección de prueba (staging). En cualquier otra,
   la app no muestra la opción ni envía nada. Más en docs/reportes-anonimos.md */
(function (raiz) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logica.js') : raiz.Logica;
  const HOST_PRUEBA = 'vigia-dengue-staging.pages.dev';
  const HOST_PRODUCCION = 'vigia-dengue.pages.dev';
  /* Para encenderlo de verdad: PRODUCCION = true y poner quién responde por los datos.
     Antes, los pasos de docs/reportes-anonimos.md
     RESPONSABLE y CORREO salen en los avisos de datos. Mientras estén vacíos, el
     panel del médico de la web pública no abre, aunque tenga clave. */
  const PRODUCCION = false;
  const RESPONSABLE = '';
  const CORREO = '';
  const host = raiz.location ? raiz.location.hostname : '';
  const PRUEBA = host === HOST_PRUEBA;
  const ACTIVO = PRUEBA || (PRODUCCION && host === HOST_PRODUCCION);

  /* Verificador de personas (Turnstile de Cloudflare) contra envíos falsos. Es la
     clave pública del sitio; la secreta va en Cloudflare como TURNSTILE_SECRETO.
     Para la web pública, el dueño crea la suya y la pone en VERIFICADOR_REAL.
     La de prueba es la que publica Cloudflare para probar: deja pasar siempre. */
  const VERIFICADOR_REAL = '';
  const VERIFICADOR = PRUEBA ? '1x00000000000000000000AA' : VERIFICADOR_REAL;

  const EDADES = ['0-4', '5-11', '12-17', '18-59', '60+'];
  const DIAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11+'];

  const rangoEdad = e => e == null || !(e >= 0 && e <= 120) ? null : e < 5 ? '0-4' : e < 12 ? '5-11' : e < 18 ? '12-17' : e < 60 ? '18-59' : '60+';

  /* Semana epidemiológica: de domingo a sábado, y es del año donde cae su miércoles. */
  function semana(ts) {
    const d = new Date(ts);
    const miercoles = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + 3));
    const n = Math.floor((miercoles - Date.UTC(miercoles.getUTCFullYear(), 0, 1)) / 86400000 / 7) + 1;
    return `${miercoles.getUTCFullYear()}-S${String(n).padStart(2, '0')}`;
  }

  /* Lo único que sale del celular. Sin nombre, DNI, teléfono ni ubicación. */
  function armar(paciente, codigoDistrito, ahora) {
    const f = paciente.ficha;
    const dia = L.diaEnfermedad(f.inicio, ahora);
    return {
      distrito: /^\d{6}$/.test(codigoDistrito) ? codigoDistrito : null,
      semana: semana(ahora),
      edad: rangoEdad(f.edad),
      dia: dia >= 1 ? (dia > 10 ? '11+' : String(dia)) : null,
      alarma: L.senales(paciente).length > 0
    };
  }

  const api = { ACTIVO, PRUEBA, PRODUCCION, VERIFICADOR, VERIFICADOR_REAL, RESPONSABLE, CORREO, HOST_PRUEBA, HOST_PRODUCCION, EDADES, DIAS, rangoEdad, semana, armar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Reporte = api;
})(typeof window !== 'undefined' ? window : globalThis);
