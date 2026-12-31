/* Modo noche. Va en la cabecera para poner los colores antes de pintar y que no
   haya un destello blanco. Sin elegir nada, sigue lo que tenga el celular. */
(function (raiz) {
  'use strict';
  const CLAVE = 'vigia-dengue:noche';
  const celular = raiz.matchMedia ? raiz.matchMedia('(prefers-color-scheme: dark)') : null;
  const delCelular = () => !!(celular && celular.matches);
  let elegido = null; // true, false o null (como el celular)
  try { const v = JSON.parse(raiz.localStorage.getItem(CLAVE)); if (typeof v === 'boolean') elegido = v; } catch (e) { /* sin acceso */ }
  const activo = () => elegido === null ? delCelular() : elegido;
  const aplicar = () => { raiz.document.documentElement.classList.toggle('noche', activo()); };
  function alternar() {
    const nuevo = !activo();
    /* Si queda igual que el celular, se vuelve a seguir al celular. */
    elegido = nuevo === delCelular() ? null : nuevo;
    try { if (elegido === null) raiz.localStorage.removeItem(CLAVE); else raiz.localStorage.setItem(CLAVE, JSON.stringify(elegido)); } catch (e) { /* solo dura esta vez */ }
    aplicar();
  }
  if (celular && celular.addEventListener) celular.addEventListener('change', aplicar);
  aplicar();
  raiz.Tema = { CLAVE, activo, alternar, aplicar };
})(window);
