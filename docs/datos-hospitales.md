# Datos de hospitales: cómo conseguirlos

Revisado el 30/12/2026.

## Qué existe

| Dato | Fuente | Límite |
| --- | --- | --- |
| Teléfono, dirección y coordenadas de cada establecimiento | [RENIPRESS en datos abiertos](https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress) (CSV mensual, licencia ODC-BY) | No dice cuáles tienen unidad de dengue. Falta revisar cuántos teléfonos vienen llenos. |
| Qué establecimientos tienen unidad de dengue (UVICLIN) y sus camas | Tablero «camas dengue» del Minsa, enlazado en la app | Sin teléfonos y sin una vía oficial para que otra app lea los datos. |
| Camas disponibles en tiempo real | No encontramos una fuente oficial | La app no debe mostrar cifras propias de camas. |

## Camino

1. Cruzar la lista de UVICLIN del tablero con RENIPRESS para sacar teléfono, dirección y coordenadas.
2. Pedir al Minsa la lista oficial por acceso a la información pública (Ley 27806; la entidad tiene 10 días hábiles). EsSalud tiene sus propias unidades: se le pide aparte.
3. Mostrar en la app la lista por región, con su fecha, sin prometer camas.

## Borrador del pedido

> Al amparo de la Ley 27806, solicito en formato digital reutilizable (CSV o Excel):
>
> 1. La relación vigente de establecimientos de salud con Unidad de Vigilancia Clínica (UVICLIN) para dengue, con su código único RENIPRESS, nombre, región, dirección, teléfono de emergencia y horario de atención.
> 2. La forma y frecuencia con que se actualiza esa relación, y si existe un servicio o archivo público de donde otra aplicación pueda leerla.
> 3. Si existe un reporte público de camas de dengue descargable, su dirección y frecuencia de actualización.
>
> Los datos se usarán en una aplicación gratuita que orienta a pacientes con dengue sobre dónde atenderse.
