# Despliegue de DiagramLab

Guía para desplegar DiagramLab con Docker Compose, perfil `prod` de Spring, terminación TLS en nginx y healthchecks.
Todos los comandos se ejecutan desde la raíz del repositorio salvo indicación contraria.

Para un servidor en GCP, seguir además `docs/DESPLIEGUE_GCP.md` (Compute Engine, **no ejecutado**).
Las imágenes `backend-api` y `backend-web` se construyeron localmente, pero este procedimiento no se
ha ejecutado en un host con TLS real. Después del arranque, verificar con
`docs/PRUEBAS_CARGA.md`.

## 1. Requisitos

- Docker Engine con **Docker Compose v2** (`docker compose version`).
- DNS: un nombre público (en esta guía `tu-host`) que resuelva a la IP del servidor, con los puertos 80 y 443 abiertos.
- Certificados TLS reales emitidos para `tu-host` (por ejemplo, Let's Encrypt). Los certificados y las claves **no se versionan**.
- Acceso a un PostgreSQL 16; este stack incluye el servicio `postgres` con volumen persistente `diagramlab_pgdata`.
- `openssl` o `mkcert` solo si se generan certificados de desarrollo local.

El servicio `web` solo arranca con el perfil `prod` de Compose. El stack de desarrollo sigue levantándose con
`docker compose -f backend/docker-compose.yml up -d --build` (o desde `backend/` con `docker compose up -d --build`).

## 2. Configuración del entorno

Compose lee el fichero `.env` situado junto a `backend/docker-compose.yml`. Partir de la plantilla:

```bash
cp backend/.env.example backend/.env
```

Editar `backend/.env` y revisar, como mínimo, estas variables:

```dotenv
SPRING_PROFILES_ACTIVE=prod
DIAGRAMLAB_DB_PASSWORD=<contraseña-larga-y-aleatoria>
DIAGRAMLAB_DB_USER=diagramlab
DIAGRAMLAB_CORS_ALLOWED_ORIGINS=https://tu-host
DIAGRAMLAB_SHARE_BASE_URL=https://tu-host
DIAGRAMLAB_SESSION_SECURE=true
DIAGRAMLAB_TLS_CERT_PATH=./certs/fullchain.pem
DIAGRAMLAB_TLS_KEY_PATH=./certs/privkey.pem
```

El perfil `prod` de Spring exige `DIAGRAMLAB_DB_URL`, `DIAGRAMLAB_DB_USER`, `DIAGRAMLAB_DB_PASSWORD`,
`DIAGRAMLAB_CORS_ALLOWED_ORIGINS` y `DIAGRAMLAB_SHARE_BASE_URL`; además fuerza la cookie de sesión con `secure=true`.
`DIAGRAMLAB_DB_URL` se construye en Compose apuntando al servicio `postgres` (`jdbc:postgresql://postgres:5432/...`),
así que no hace falta sobreescribirlo en `.env`.

Se puede generar una contraseña aleatoria sin guardarla en la documentación:

```bash
openssl rand -hex 32
```

Las rutas de los certificados son relativas al directorio `backend/`, no al directorio desde el que se invoca Docker.
También se pueden usar rutas absolutas en `.env`. `backend/.env` está ignorado por Git.

## 3. Certificados TLS

### Producción

Copiar el certificado y la clave reales a `backend/certs/` (o a las rutas configuradas en `.env`):

```bash
mkdir -p backend/certs
# Copiar aquí los archivos emitidos para tu-host:
#   backend/certs/fullchain.pem
#   backend/certs/privkey.pem
chmod 600 backend/certs/privkey.pem
```

El directorio `backend/certs/` está ignorado por Git. La imagen del frontend **no contiene certificados**: Compose los monta
en `/etc/nginx/certs/` en modo solo lectura. nginx escucha HTTP en 80 (responde `/health` y redirige el resto a HTTPS) y
HTTPS en 443 con TLS 1.2/1.3.

### Desarrollo local (certificado autofirmado)

**Aviso: un certificado autofirmado es válido únicamente para desarrollo local. No se usa en producción
porque el navegador no valida la cadena de confianza y el perfil `prod` envía cookies `secure`.**

Con `mkcert`:

```bash
mkdir -p backend/certs
mkcert -install
mkcert -cert-file backend/certs/fullchain.pem -key-file backend/certs/privkey.pem \
  diagramlab.local localhost 127.0.0.1
```

Alternativamente con `openssl`:

```bash
mkdir -p backend/certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout backend/certs/privkey.pem \
  -out backend/certs/fullchain.pem \
  -subj "/CN=diagramlab.local" \
  -addext "subjectAltName=DNS:diagramlab.local,DNS:localhost,IP:127.0.0.1"
chmod 600 backend/certs/privkey.pem
```

Añadir `127.0.0.1 diagramlab.local` a `/etc/hosts` si se usa ese nombre, y usar `https://diagramlab.local` en
`DIAGRAMLAB_CORS_ALLOWED_ORIGINS` y `DIAGRAMLAB_SHARE_BASE_URL`.

## 4. Despliegue

Comando exacto, ejecutado desde la raíz del repositorio:

```bash
docker compose -f backend/docker-compose.yml --profile prod up -d --build
```

Esto construye la imagen de la API (multi-stage Maven) y la del frontend (`npm ci` + `npm run build` sobre nginx),
arranca PostgreSQL, espera a que esté sano, arranca la API y, cuando su healthcheck esté sano, arranca `web`.

Healthchecks:

- API: definido en `backend/Dockerfile` con `curl` contra `http://localhost:8081/actuator/health` (no se duplica en Compose).
- Web: definido en `backend/docker-compose.yml` con `wget -qO- http://localhost/health` (la imagen nginx de Alpine no trae `curl`).
- PostgreSQL: `pg_isready` en Compose.

## 5. Verificación

```bash
docker compose -f backend/docker-compose.yml ps
docker compose -f backend/docker-compose.yml logs -f api web
docker compose -f backend/docker-compose.yml exec -T api curl -fsS http://localhost:8081/actuator/health
docker compose -f backend/docker-compose.yml exec -T web wget -qO- http://localhost/health
curl -fsS https://tu-host/health
```

Comprobaciones funcionales:

1. `curl -I http://tu-host/` devuelve `301` a `https://tu-host/`.
2. Abrir `https://tu-host` y cargar el editor: se deben ver los nodos del canvas sin errores de API en la consola del navegador.
3. Crear un diagrama, recargar la página y confirmar que se restaura desde la API.
4. Generar un enlace compartido: debe tener el formato `https://tu-host/...#share=<token>`. El fragmento no viaja al
   servidor; nginx sirve el `index.html` por el fallback SPA y el cliente lee `#share=...` para cargar el diagrama.
5. Verificar la colaboración en tiempo real: dos pestañas sobre el mismo diagrama deben reflejar presencia/cambios
   mediante el proxy WebSocket `/ws`.

Los access logs de nginx registran solo la ruta (`$uri`), nunca la query string; no es necesario ocultar tokens en la URL,
y los enlaces compartidos usan el fragmento.

## 6. Notas de seguridad

- No publicar puertos innecesarios. El Compose actual expone `8081` (API) y `55432` (PostgreSQL) en el host; en
  producción eliminar esas entradas `ports` o restringirlas a `127.0.0.1`/firewall. Los contenedores se comunican por la
  red interna de Compose, así que el perfil `prod` no necesita esos mapeos.
- Rotar `DIAGRAMLAB_DB_PASSWORD` y cualquier credencial de integración al desplegar y periódicamente. No pegar secretos,
  tokens ni claves privadas en ficheros versionados ni en esta documentación.
- Usar HSTS solo cuando todos los subdominios de `tu-host` soporten HTTPS: la configuración actual envía
  `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
- El rate limit de enlaces compartidos sigue **en memoria por JVM** (DT-15): se reinicia con cada reinicio de la API y no
  se comparte entre réplicas. No escalar la API a varias instancias esperando un límite global sin una solución compartida.
  El comportamiento local (60 peticiones aceptadas, `429` con `Retry-After`) se verificó con k6; ver
  `docs/PRUEBAS_CARGA.md`. nginx ya envía `X-Forwarded-For` a la API.
- Mantener actualizado el sistema base de las imágenes y renovar los certificados antes de su caducidad.

## 7. Parada y rollback

Detener el stack completo (incluido `web`):

```bash
docker compose -f backend/docker-compose.yml --profile prod down
```

`down` sin `--volumes` conserva `diagramlab_pgdata`. Para volver a una versión anterior de las imágenes:

1. Detener el stack con el comando anterior.
2. Volver al commit o etiqueta anterior del repositorio que contenga las versiones de `backend/Dockerfile`,
   `frontend/Dockerfile` y `frontend/nginx.conf` deseadas (`git checkout <TAG_ANTERIOR>`).
3. Reconstruir y arrancar con `docker compose -f backend/docker-compose.yml --profile prod up -d --build`.
4. Si la versión nueva aplicó migraciones de Flyway, **no** se hace downgrade automático del esquema. Restaurar la base de
   datos desde un backup anterior siguiendo `docs/RUNBOOK_DATOS.md` antes de arrancar la versión antigua.

Verificar después del rollback con los comandos de la sección 5.
