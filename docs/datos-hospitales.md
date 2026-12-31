# Datos de hospitales: cómo conseguirlos

Revisado el 30/12/2026.

## Qué hay en la app (30/12/2026)

Pantalla «Centros de atención y unidades de dengue» (Ayuda e información). La lista va dentro de la app, así que sirve sin internet.

- **Qué incluye:** 276 establecimientos: hospitales generales del Minsa, de gobiernos regionales y de EsSalud, y los que el tablero de camas de dengue del Minsa muestra con UVICLIN (89). No incluye clínicas privadas ni hospitales de una sola especialidad.
- **Qué no promete:** no dice que haya emergencia, camas ni atención en ese momento.
- **Dado de baja:** de los 90 UVICLIN del tablero, el 2100 (E.S. Castilla, Piura) figura como «BAJA DEFINITIVA» en el registro y no se muestra.
- **Huecos:** 12 sin teléfono y 7 sin punto en el mapa (no salen en «los más cercanos»; si el GPS da su provincia, se muestran aparte). De los 7, en 5 el registro no trae coordenadas y en 2 (Camaná y Llata) el punto cae en otro departamento, así que se descarta: Hospital de Camaná, Hospital Daniel A. Carrión (Callao), Hospital de Llata, Hospital Almanzor Aguinaga (Chiclayo), Hospital II Cañete, Hospital Dos de Mayo (Lima) y Hospital II Pucallpa.
- **Sin probar:** nadie ha llamado a los teléfonos.

### Cómo actualizarla

1. Bajar el CSV del mes de RENIPRESS (datos abiertos, licencia ODC-BY).
2. Leer del tablero del Minsa los códigos con UVICLIN y guardarlos en `data/uviclin-AAAA-MM-DD.csv`.
3. `node herramientas/hospitales.js <registro.csv> <fecha del registro> data/uviclin-AAAA-MM-DD.csv`
4. `node herramientas/version.js && node --test pruebas/*.test.js`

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
| Camas disponibles en tiempo real | No encontramos una fuente oficial | La app no debe mostrar cifras propias de camas. |

## Camino

1. Cruzar la lista de UVICLIN del tablero con RENIPRESS para sacar teléfono, dirección y coordenadas. **Hecho** (30/12/2026).
2. Pedir al Minsa la lista oficial por acceso a la información pública (Ley 27806; la entidad tiene 10 días hábiles). EsSalud tiene sus propias unidades: se le pide aparte.
3. Mostrar en la app la lista por región, con su fecha, sin prometer camas. **Hecho** en staging.

## Borrador del pedido

> Al amparo de la Ley 27806, solicito en formato digital reutilizable (CSV o Excel):
>
> 1. La relación vigente de establecimientos de salud con Unidad de Vigilancia Clínica (UVICLIN) para dengue, con su código único RENIPRESS, nombre, región, dirección, teléfono de emergencia y horario de atención.
> 2. La forma y frecuencia con que se actualiza esa relación, y si existe un servicio o archivo público de donde otra aplicación pueda leerla.
> 3. Si existe un reporte público de camas de dengue descargable, su dirección y frecuencia de actualización.
>
> Los datos se usarán en una aplicación gratuita que orienta a pacientes con dengue sobre dónde atenderse.
