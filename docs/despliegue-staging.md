# Desplegar en Cloudflare Pages

La rama `staging` publica las pruebas. La rama `main` lleva el código de producción.

El repositorio ya trae lo necesario: `wrangler.toml` (nombre del proyecto y carpeta `public/`) y `public/_headers` (cabeceras de seguridad y petición a los buscadores de no indexar). El comando de compilación no genera nada: corre las pruebas (`node --test pruebas/*.test.js`, con la versión de Node de `.node-version`) y, si alguna falla, no se publica.

## Conectarlo una vez

1. En Cloudflare: **Workers & Pages** → **Create application**. Al final de la pantalla, entra por el enlace de **Pages** (no Workers) y elige **Import an existing Git repository**.
2. Autoriza GitHub solo para el repositorio `vigia-dengue`, selecciónalo y pulsa **Begin setup**.
3. Completa:
   - Project name: `vigia-dengue-staging` (debe coincidir con `wrangler.toml`)
   - Production branch: `staging`
   - Build command: `node --test pruebas/*.test.js`
   - Build output directory: `public`
4. **Save and Deploy**.

La dirección queda en la pantalla del proyecto, normalmente `https://vigia-dengue-staging.pages.dev`.

## Actualizar

Cada vez que se sube algo a `staging`, Cloudflare vuelve a publicar solo. Cloudflare también genera vistas previas de otras ramas; se pueden apagar en la configuración del proyecto.

## Producción

Un segundo proyecto de Pages, `vigia-dengue`, sobre el mismo repositorio: rama de producción `main`, el mismo comando de compilación y carpeta de salida `public`. `wrangler.toml` conserva el nombre del proyecto de staging.

Para publicar un cambio: probarlo en `staging` y después llevar esos mismos commits a `main`. La excepción es el bloque de prueba (reporte anónimo y consultorio) al final de `wrangler.toml`: se quita en `main` ([por qué](reportes-anonimos.md)).

## Qué se ve en staging y en producción

- La app del paciente completa, con datos guardados en cada celular.
- **Solo en staging:** el panel del médico (`/medico`) y «Compartir con mi médico», con datos inventados.
- **En producción** no funcionan: faltan las condiciones para datos reales (ver [pendientes](pendientes.md)).
- Cualquiera que tenga la dirección puede abrirla. Las reglas no tienen validación médica: ver [pendientes](pendientes.md).

## Panel del médico en staging

Usa la misma base de datos D1 de prueba que el reporte anónimo. **Solo datos inventados.**

Una sola vez, el dueño de la app pone la clave del panel en Cloudflare:

1. Workers & Pages → `vigia-dengue-staging` → Settings → Variables and Secrets → Add.
2. Nombre: `VIGIA_CLAVE_MEDICO`. Valor: una frase propia de 16 caracteres o más, sin espacios ni tildes. Marcar **Encrypt** y guardar.
3. Deployments → el último → Retry deployment.

Mientras no esté puesta, el panel no deja entrar a nadie. La clave no se escribe en el repositorio.

Para mostrarlo:

1. El médico abre `https://vigia-dengue-staging.pages.dev/medico` en una computadora y escribe la clave.
2. Toca «Cargar 3 pacientes inventados» para ver la lista ordenada.
3. Toca «Nuevo paciente», escribe un nombre inventado y aparece un código QR.
4. Con un celular se escanea el código, se anota lo básico y se acepta compartir. Para que se llene la cartilla hay que anotar el día en que empezó a sentirse mal.
5. En el panel se toca «Actualizar». La ficha tiene la prueba del torniquete y «PDF para la historia clínica».

Los datos de prueba se borran uno por uno con «Borrar».
