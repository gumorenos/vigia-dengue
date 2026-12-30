# Datos de hospitales: cómo conseguirlos

Revisado el 30/12/2026.

## Qué hay en la app (30/12/2026, staging)

Pantalla «Hospitales y teléfonos» (Ayuda e información). La lista va dentro de la app, así que sirve sin internet.

- **Qué incluye:** 276 establecimientos: hospitales generales del Minsa, de gobiernos regionales y de EsSalud, y los que el tablero de camas de dengue del Minsa muestra con UVICLIN (89). No incluye clínicas privadas ni hospitales de una sola especialidad.
- **Qué no promete:** no dice que haya emergencia, camas ni atención en ese momento.
- **Dado de baja:** de los 90 UVICLIN del tablero, el 2100 (E.S. Castilla, Piura) figura como «BAJA DEFINITIVA» en el registro y no se muestra.
- **Huecos:** 12 sin teléfono y 7 sin punto en el mapa (estos no salen en «los más cercanos»).
- **Sin probar:** nadie ha llamado a los teléfonos.

### Cómo actualizarla

1. Bajar el CSV del mes de RENIPRESS (datos abiertos, licencia ODC-BY).
2. Leer del tablero del Minsa los códigos con UVICLIN y guardarlos en `data/uviclin-AAAA-MM-DD.csv`.
3. `node herramientas/hospitales.js <registro.csv> <fecha del registro> data/uviclin-AAAA-MM-DD.csv`
4. `node herramientas/version.js && node --test pruebas/*.test.js`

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
