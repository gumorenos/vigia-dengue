/* Reporte anónimo para ver en qué distritos hay más dengue.
   APAGADO: con ACTIVO en false la app no muestra la opción ni envía nada.
   Cómo encenderlo: docs/reportes-anonimos.md */
(function (raiz) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logica.js') : raiz.Logica;
  const ACTIVO = false;

  const DEPARTAMENTOS = ['Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'];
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

  /* Mayúsculas y sin tildes, para que un distrito escrito de dos formas cuente junto. */
  function distritoLimpio(t) {
    const d = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
    return /^[A-Z][A-Z .'-]{2,39}$/.test(d) ? d : null;
  }

  /* Lo único que sale del celular. Sin nombre, DNI, teléfono ni ubicación. */
  function armar(paciente, lugar, ahora) {
    const f = paciente.ficha;
    const dia = L.diaEnfermedad(f.inicio, ahora);
    return {
      departamento: DEPARTAMENTOS.includes(lugar.departamento) ? lugar.departamento : null,
      distrito: distritoLimpio(lugar.distrito),
      semana: semana(ahora),
      edad: rangoEdad(f.edad),
      dia: dia >= 1 ? (dia > 10 ? '11+' : String(dia)) : null,
      alarma: paciente.alarmas.length > 0
    };
  }

  const api = { ACTIVO, DEPARTAMENTOS, EDADES, DIAS, rangoEdad, semana, distritoLimpio, armar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Reporte = api;
})(typeof window !== 'undefined' ? window : globalThis);
