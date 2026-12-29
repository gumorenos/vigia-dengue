# Desplegar en staging (Cloudflare Pages)

La rama `staging` es la que se publica. `main` queda reservada y no se toca.

El repositorio ya trae lo necesario: `wrangler.toml` (nombre del proyecto y carpeta `public/`) y `public/_headers` (cabeceras de seguridad y petición a los buscadores de no indexar). No hay comando de compilación.

## Conectarlo una vez

1. En Cloudflare: **Workers & Pages** → **Create application**. Al final de la pantalla, entra por el enlace de **Pages** (no Workers) y elige **Import an existing Git repository**.
2. Autoriza GitHub solo para el repositorio `vigia-dengue`, selecciónalo y pulsa **Begin setup**.
3. Completa:
   - Project name: `vigia-dengue-staging` (debe coincidir con `wrangler.toml`)
   - Production branch: `staging`
   - Build command: vacío
   - Build output directory: `public`
4. **Save and Deploy**.

La dirección queda en la pantalla del proyecto, normalmente `https://vigia-dengue-staging.pages.dev`.

## Actualizar

Cada vez que se sube algo a `staging`, Cloudflare vuelve a publicar solo. Cloudflare también genera vistas previas de otras ramas; se pueden apagar en la configuración del proyecto.

## Qué se ve en staging

- La app del paciente completa, con datos guardados en cada celular.
- **No** funcionan el panel del médico ni «Compartir con mi médico»: necesitan el servidor de `servidor/`, que todavía no está listo para publicarse (ver [pendientes](pendientes.md)).
- Cualquiera que tenga la dirección puede abrirla. Usar solo datos de ejemplo.
