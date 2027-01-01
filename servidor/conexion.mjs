/* En IPv6 un aparato puede usar muchas direcciones: para frenar repetidos cuenta
   el bloque entero (/64). Igual que en avisos/worker.mjs, que se publica aparte. */
export function conexion(ip) {
  if (!ip || !ip.includes(':') || ip.includes('.')) return ip || '';
  const [inicio, fin] = ip.toLowerCase().split('::').map(p => p ? p.split(':') : []);
  const grupos = fin ? [...inicio, ...Array(8 - inicio.length - fin.length).fill('0'), ...fin] : inicio;
  return grupos.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}
