/* Lee como mucho "tope" bytes de lo que llega: lo que pase de ahí no llega a
   juntarse en memoria. Devuelve null si es más grande. */
export async function leer(request, tope) {
  if (Number(request.headers.get('Content-Length')) > tope) return null;
  if (!request.body) return '';
  const lector = request.body.getReader(), texto = new TextDecoder();
  let total = 0, junto = '';
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return junto + texto.decode();
    total += value.byteLength;
    if (total > tope) { lector.cancel().catch(() => {}); return null; }
    junto += texto.decode(value, { stream: true });
  }
}
