# Datos de hospitales: cómo conseguirlos

Revisado el 30/12/2026.

## Qué hay en la app (30/12/2026)

Pantalla «Centros de atención y unidades de dengue» (Ayuda e información). La lista va dentro de la app, así que sirve sin internet.

- **Qué incluye:** 278 establecimientos: hospitales generales del Minsa, de gobiernos regionales y de EsSalud, y los que el tablero de camas de dengue del Minsa muestra con UVICLIN (89). No incluye clínicas privadas ni hospitales de una sola especialidad.
- **Camas libres:** se leen solas del tablero del Minsa dos veces al día (ver abajo), cada cifra con su fecha. La app lleva además una copia del 29/12/2026 para cuando no hay internet: 182 establecimientos (141 con camas de hospital, de cualquier enfermedad, y 89 con camas de la unidad de dengue).
- **Categoría:** cada establecimiento muestra la que le da el registro RENIPRESS (de I-3 a III-E). No dice qué puede atender hoy.
- **Qué no promete:** no dice que haya emergencia, atención ni camas libres en ese momento.
- **Camas que no están:** el 29/12 el tablero traía 156 establecimientos con camas de hospital. 15 son institutos u hospitales de una sola especialidad, que la lista no incluye.
- **Código antiguo:** el tablero todavía usa el código dado de baja del Hospital Regional de Ayacucho; la herramienta lo pasa al código vigente.
- **Dado de baja:** de los 90 UVICLIN del tablero, el 2100 (E.S. Castilla, Piura) figura como «BAJA DEFINITIVA» en el registro y no se muestra.
- **Huecos:** 12 sin teléfono y 7 sin punto en el mapa (no salen en «los más cercanos»; si el GPS da su provincia, se muestran aparte). De los 7, en 5 el registro no trae coordenadas y en 2 (Camaná y Llata) el punto cae en otro departamento, así que se descarta: Hospital de Camaná, Hospital Daniel A. Carrión (Callao), Hospital de Llata, Hospital Almanzor Aguinaga (Chiclayo), Hospital II Cañete, Hospital Dos de Mayo (Lima) y Hospital II Pucallpa.
- **Sin probar:** nadie ha llamado a los teléfonos.

### Lectura diaria de las camas

`lector-camas/worker.mjs` corre en Cloudflare (plan gratis), como el Worker `vigia-dengue-camas`, con un horario a las 8:00 y 18:00 de Lima. Entra por el enlace público del tablero, sin claves, y guarda la lectura en un espacio KV. La app la pide al abrir la pantalla de hospitales; el pedido no lleva datos de la persona.

- **Qué lee:** por establecimiento y por día, «Total camas» y «Camas ocupadas» (página HOSPITALIZACIÓN, todas las enfermedades) y «Camas ofertadas» y «Camas ocupadas» (página UVICLIN). Libres = total menos ocupadas. Toma el último día reportado de los 3 últimos.
- **Fechas:** la de cada cifra es el día al que el tablero la asigna. La de «última revisión» es cuando el lector la leyó.
- **Si falla:** se conserva la lectura anterior, con su fecha. No la reemplaza por una con menos de 100 hospitales o 40 unidades, ni por una más antigua. Con más de dos días, la app avisa.
- **Sin garantía:** no es una vía oficial. Si el Minsa publica un tablero nuevo, hay que cambiar el enlace y los identificadores que están al inicio de `worker.mjs`.
- **Publicar un cambio:** `npx wrangler deploy -c lector-camas/wrangler.toml`. Es aparte del despliegue de la app.

### Cómo actualizar la lista

1. Bajar el CSV del mes de RENIPRESS (datos abiertos, licencia ODC-BY).
2. Leer del tablero del Minsa los códigos con UVICLIN y guardarlos en `data/uviclin-AAAA-MM-DD.csv`.
3. Del mismo tablero y del mismo día (copia sin internet), copiar a `data/camas-AAAA-MM-DD.csv` las camas y las ocupadas por establecimiento: página HOSPITALIZACIÓN (tabla «Oferta regular y ocupación dengue») y página UVICLIN. Se abren las regiones hasta ver cada establecimiento y se comprueba que las sumas cuadren con los totales.
4. `node herramientas/hospitales.js <registro.csv> <fecha del registro> data/uviclin-AAAA-MM-DD.csv data/camas-AAAA-MM-DD.csv`
5. `node herramientas/version.js && node --test pruebas/*.test.js`

### Ubicación y mapa

- **GPS:** se pide solo al tocar «Usar mi ubicación (GPS)». La distancia y el distrito se calculan en el celular. Para saber el distrito se baja `limites.json` con todo el país (unos 380 KB comprimido), así el pedido no dice dónde está la persona.
- **A mano:** departamento, provincia y distrito. Funciona sin GPS y sin internet.
- **Mapa:** solo al tocar «Ver el mapa aquí». Usa Leaflet 1.9.4 (BSD-2, en `public/vendor/leaflet/`) e imágenes de OpenStreetMap. Quien las sirve ve la zona, y la pantalla lo avisa. Su [política de uso](https://operations.osmfoundation.org/policies/tiles/) admite poco tráfico: si la app crece, hay que cambiar de proveedor.
- **Límites y lista de distritos:** Instituto Geográfico Nacional, publicados por OCHA en HDX (CC BY-IGO), los mismos que usa Barrio 24. Son de 2020: Pangoa figura unido con Mazamari. Se rehacen con `node herramientas/limites.js <barrio-24/public/limites>`.

## Qué existe

| Dato | Fuente | Límite |
| --- | --- | --- |
| Teléfono, dirección y coordenadas de cada establecimiento | [RENIPRESS en datos abiertos](https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress) (CSV mensual, licencia ODC-BY) | No dice cuáles tienen unidad de dengue. Falta revisar cuántos teléfonos vienen llenos. |
| Qué establecimientos tienen unidad de dengue (UVICLIN) y sus camas | Tablero «camas dengue» del Minsa, enlazado en la app | Sin teléfonos y sin una vía oficial para que otra app lea los datos. |
| Camas por establecimiento | Tablero «camas dengue» del Minsa | Es el corte de un día, no tiempo real. La app lo lee dos veces al día y lo muestra con su fecha, sin prometer que siga así. |
| Camas disponibles en tiempo real | No encontramos una fuente oficial | La app no las muestra. |

## Camino

1. Cruzar la lista de UVICLIN del tablero con RENIPRESS para sacar teléfono, dirección y coordenadas. **Hecho** (30/12/2026).
2. Pedir al Minsa la lista oficial por acceso a la información pública (Ley 27806; la entidad tiene 10 días hábiles). EsSalud tiene sus propias unidades: se le pide aparte.
3. Mostrar en la app la lista por región, con su fecha. **Hecho**.
4. Mostrar las camas libres del tablero con la fecha del dato. **Hecho** (30/12/2026).

## Borrador del pedido

> Al amparo de la Ley 27806, solicito en formato digital reutilizable (CSV o Excel):
>
> 1. La relación vigente de establecimientos de salud con Unidad de Vigilancia Clínica (UVICLIN) para dengue, con su código único RENIPRESS, nombre, región, dirección, teléfono de emergencia y horario de atención.
> 2. La forma y frecuencia con que se actualiza esa relación, y si existe un servicio o archivo público de donde otra aplicación pueda leerla.
> 3. Si existe un reporte público de camas de dengue descargable, su dirección y frecuencia de actualización.
>
> Los datos se usarán en una aplicación gratuita que orienta a pacientes con dengue sobre dónde atenderse.
