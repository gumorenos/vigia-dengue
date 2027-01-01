'use strict';
/* La propuesta de láminas solo se muestra en la versión de prueba. */
if (!window.Provisional.ACTIVO) location.replace('./');
for (const b of document.querySelectorAll('[data-imprimir]')) {
  b.addEventListener('click', () => { document.body.className = b.dataset.imprimir; window.print(); });
}
