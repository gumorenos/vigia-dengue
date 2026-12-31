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

Para publicar un cambio: probarlo en `staging` y después llevar esos mismos commits a `main`. La excepción es el bloque de prueba del reporte anónimo al final de `wrangler.toml`: se quita en `main` ([por qué](reportes-anonimos.md)).

## Qué se ve en staging y en producción

- La app del paciente completa, con datos guardados en cada celular.
- **No** funcionan el panel del médico ni «Compartir con mi médico»: necesitan el servidor de `servidor/`, que todavía no está listo para publicarse (ver [pendientes](pendientes.md)).
- Cualquiera que tenga la dirección puede abrirla. Las reglas no tienen validación médica: ver [pendientes](pendientes.md).
