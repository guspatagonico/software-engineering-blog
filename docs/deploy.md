# Deployment

El blog se compila como sitio estático con Astro y se publica por SSH en un VPS
de Hetzner. El build es parametrizable para poder servir el mismo código en
distintos dominios y base paths.

## Entornos

| Entorno  | URL                                     | Base path             | Rama      |
| -------- | --------------------------------------- | --------------------- | --------- |
| Staging  | https://seblog.brainsource.dev/         | `/`                   | `staging` |
| Legacy   | https://dev.ecim.tech/software-engineering | `/software-engineering` | manual |

Los valores por defecto de `astro.config.mjs` conservan el entorno legacy. El
workflow de staging los sobrescribe con:

```bash
PUBLIC_SITE_URL=https://seblog.brainsource.dev
PUBLIC_BASE_PATH=/
```

`PUBLIC_SITE_URL` alimenta `site` (canonical, Open Graph, sitemap) y
`PUBLIC_BASE_PATH` alimenta `base` (rutas de assets y navegación).

## Infraestructura

- VPS Hetzner: `167.233.236.10` (Ubuntu 26.04).
- Caddy corre en Docker (`caddy-travel`) y publica los sitios estáticos desde
  `/home/deploy/apps/<app>` montados read-only en `/var/www/<app>`.
- El sitio vive en `/home/deploy/apps/seblog` y se sirve en `/var/www/seblog`.
- El `Caddyfile` y el `docker-compose.yml` están en
  `/home/deploy/apps/travel-planner` y se editan en el servidor con backups
  fechados.
- El bloque de Caddy versionado en este repo es
  [`deploy/caddy/seblog.caddy`](../deploy/caddy/seblog.caddy).

## CI y deploy

- `.github/workflows/ci.yml`: lint, typecheck y build en PR y push a `main`.
- `.github/workflows/deploy-staging.yml`: en push a `staging` o ejecución
  manual, valida, compila con la URL de staging y sincroniza `dist/` con
  `rsync --delete --delay-updates`. Al final corre un health check (home 200,
  asset CSS, redirect HTTP→HTTPS 308).

### Secrets del environment `staging`

| Secret            | Valor                                   |
| ----------------- | --------------------------------------- |
| `DEPLOY_SSH_KEY`  | Clave privada ed25519 del deploy        |
| `DEPLOY_HOST`     | `167.233.236.10`                        |
| `DEPLOY_USER`     | `deploy`                                |
| `DEPLOY_PATH`     | `/home/deploy/apps/seblog`              |
| `SSH_KNOWN_HOSTS` | Salida de `ssh-keyscan -H 167.233.236.10` |

La clave pública correspondiente está en
`/home/deploy/.ssh/authorized_keys` con el comentario
`github-actions-deploy-seblog`.

## Flujo de ramas

1. Features → PR → `main`.
2. Para previsualizar en staging: `git merge main` sobre `staging` y push.
3. El push a `staging` dispara el deploy automático.

## Verificación manual

```bash
curl -I https://seblog.brainsource.dev/            # 200 + X-Robots-Tag
curl -I http://seblog.brainsource.dev/             # 308 -> https
curl -fsS https://seblog.brainsource.dev/ | grep -q 'The SE Blog'
```

## Rollback

1. Revertir el commit problemático en `staging` y pushear: el workflow vuelve a
   publicar el estado anterior.
2. Si el problema es de infraestructura, restaurar el backup fechado de
   `Caddyfile`/`docker-compose.yml` y recargar Caddy:

   ```bash
   ssh brainsource.dev
   cd /home/deploy/apps/travel-planner
   cp Caddyfile.bak-<timestamp> Caddyfile
   docker exec caddy-travel caddy validate --config /etc/caddy/Caddyfile
   docker compose up -d --no-deps caddy
   ```

## Troubleshooting

- **TLS falla en el subdominio**: verificar que exista el site block en el
  `Caddyfile` y que el contenedor esté corriendo; Caddy emite el certificado
  Let's Encrypt automáticamente.
- **404 en assets**: confirmar que `dist/` se publicó completo y que el mount
  `/home/deploy/apps/seblog:/var/www/seblog:ro` está presente en el compose.
- **Rutas con `/software-engineering`**: el build se hizo sin
  `PUBLIC_BASE_PATH=/`.
