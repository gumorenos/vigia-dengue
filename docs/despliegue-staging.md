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

Una sola vez, el dueño de la app pone en Cloudflare su clave de dueño:

1. Workers & Pages → `vigia-dengue-staging` → Settings → Variables and Secrets → Add.
2. Nombre: `VIGIA_CLAVE_MEDICO`. Valor: una frase propia de 16 caracteres o más, sin espacios ni tildes. Marcar **Encrypt** y guardar.
3. Deployments → el último → Retry deployment.

Mientras no esté puesta, el panel no deja entrar a nadie. La clave no se escribe en el repositorio.

Para mostrarlo:

1. El dueño abre `https://vigia-dengue-staging.pages.dev/medico`, escribe su clave, crea una cuenta con el nombre del médico y le da la clave que aparece (se ve una sola vez). Con la clave del dueño no se ven pacientes. Ahí también se cambia o anula una cuenta y se ve el registro de accesos.
2. El médico entra con la clave de su cuenta y toca «Cargar 3 pacientes inventados» para ver la lista ordenada.
3. Toca «Nuevo paciente», escribe un nombre inventado y aparece un código QR.
4. Con un celular se escanea el código, se anota lo básico y se acepta compartir. Para que se llene la cartilla hay que anotar el día en que empezó a sentirse mal.
5. En el panel se toca «Actualizar». La ficha tiene la prueba del torniquete y «PDF para la historia clínica».

Los datos de prueba se borran uno por uno con «Borrar». Una ficha sin nada nuevo en 30 días se borra sola (plazo provisional, falta la revisión legal). El registro de accesos se guarda 365 días. Las copias de la base son las de D1 («Time Travel»), que en el plan gratis guarda 7 días: lo borrado sigue en esas copias durante ese tiempo.

## Cuidar desde otro celular (solo staging)

Se prueba con dos celulares, o dos navegadores distintos, y datos inventados:

1. En el primero: «Más» → «Cuidar desde otro celular», aceptar y crear la invitación (código QR y enlace, un solo uso, 24 horas).
2. En el segundo: abrir el enlace, aceptar y, si quiere, «Avisarme».
3. El segundo solo mira. El primero puede dejar de compartir cuando quiera y se borra lo enviado.

Los datos van cifrados en el celular; la llave viaja en el enlace, después de `#`, y el servidor no la recibe. Lo enviado se borra si pasan 7 días sin nada nuevo (`FAMILIA_PLAZO_DIAS`, provisional). Está encendido con `FAMILIA_PRUEBA = "on"` en el `wrangler.toml` de `staging`, que no debe pasar a `main`. En iPhone las notificaciones piden la app instalada.
