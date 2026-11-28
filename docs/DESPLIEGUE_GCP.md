# Despliegue en GCP: Compute Engine primero

> **Estado: NO DESPLEGADO.** Esta es una guía reproducible para que ejecutes el despliegue tú
> mismo. No hay proyecto, VM, IP, DNS ni despliegue verificados en GCP. Las imágenes `backend-api`
> y `backend-web` sí se construyeron localmente, y la API local respondió con health `UP`; eso no
> equivale a un despliegue en la nube.

## 1. Por qué Compute Engine antes que Cloud Run

La arquitectura actual depende de estado en memoria:

- Sesión HTTP `JSESSIONID` en la JVM.
- Canal STOMP sobre WebSocket con heartbeats y presencia en memoria.
- Rate limit de `/api/v1/shared/**` en memoria por JVM (DT-15).
- nginx termina TLS y proxya `/api` y `/ws` en el mismo contenedor del frontend.

En una VM con Docker Compose todo eso funciona sin rediseñar el código. Cloud Run exigiría además:
session affinity o un store externo, migrar el rate limit a Redis/DB, ajustar timeouts y el puerto
`PORT`, revisar el ciclo de vida de las conexiones WebSocket y garantizar cookies `Secure` detrás
del proxy de Google. Se puede hacer después como fase de aprendizaje; la sección 9 lista los pasos.

## 2. Arquitectura objetivo en Compute Engine

```text
Internet HTTPS 443 ──> VM Debian 12 (Docker Compose)
                         ├── web: nginx, TLS, SPA, proxy /api y /ws
                         ├── api: Spring Boot 4.2, puerto 8081 interno
                         └── postgres: PostgreSQL 16, volumen diagramlab_pgdata
```

- Una VM `e2-standard-2` con 30 GB de disco es suficiente para empezar; revisa la calculadora de
  precios de GCP antes de crearla.
- IP estática regional y DNS `A` que apunte a esa IP.
- Firewall: solo 22 (restringido a tu IP), 80 y 443. No abrir 8081 ni 55432.
- Certificado TLS real para el host público. El compose publica 8081/55432 en el host; el firewall
  los bloquea. Para endurecer, quita esos mapeos en una rama de despliegue: los contenedores se
  comunican por la red interna y los healthchecks usan `exec`.

## 3. Preparación local

Necesitas `gcloud` autenticado, permisos para crear instancias/firewall en el proyecto y el código
publicado en un remoto accesible desde la VM. El repositorio ya tiene `origin` configurado y el
código está en `https://github.com/fredyvaron/DiagramLab.git`, así que la VM puede clonarlo
directamente. Lo que aún no existe es el proyecto de GCP con facturación, la IP estática, el DNS y
el certificado TLS; sin eso no se puede ejecutar este despliegue.

```bash
gcloud auth login
gcloud config set project <PROJECT_ID>
gcloud services enable compute.googleapis.com

# Elegir región/zona coherentes, por ejemplo us-central1 / us-central1-a
gcloud compute addresses create diagramlab-ip --region=<REGION>
gcloud compute addresses describe diagramlab-ip --region=<REGION> --format='value(address)'
```

Crea el registro DNS `A` de `tu-host` con la IP anterior y espera a que resuelva:

```bash
dig +short tu-host
```

Firewall (sustituye `<TU_IP_PUBLICA>` por tu IP, con `/32`):

```bash
gcloud compute firewall-rules create diagramlab-allow-web \
  --network=default \
  --allow=tcp:80,tcp:443 \
  --source-ranges=0.0.0.0/0 \
  --target-tags=diagramlab

gcloud compute firewall-rules create diagramlab-allow-ssh \
  --network=default \
  --allow=tcp:22 \
  --source-ranges=<TU_IP_PUBLICA>/32 \
  --target-tags=diagramlab
```

VM:

```bash
gcloud compute instances create diagramlab-vm \
  --zone=<ZONE> \
  --machine-type=e2-standard-2 \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=30GB \
  --address=diagramlab-ip \
  --tags=diagramlab
```

## 4. Instalar Docker dentro de la VM

```bash
gcloud compute ssh diagramlab-vm --zone=<ZONE>
```

Dentro de la VM (Debian 12):

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg \
  | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian bookworm stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Cierra la sesión SSH y vuelve a entrar para que el grupo `docker` tenga efecto. Verifica:

```bash
docker version --format '{{.Server.Version}}'
docker compose version
```

## 5. Código, secretos y TLS

Clona el repositorio en la VM desde tu remote (sustituye la URL):

```bash
cd ~
git clone <URL_DEL_REPOSITORIO> Diagramas
cd Diagramas
git rev-parse HEAD
```

Configura el entorno. La plantilla ya existe; no versiones `.env`:

```bash
cp backend/.env.example backend/.env
openssl rand -hex 32    # copiar como DIAGRAMLAB_DB_PASSWORD
```

Edita `backend/.env`:

```dotenv
SPRING_PROFILES_ACTIVE=prod
DIAGRAMLAB_DB_USER=diagramlab
DIAGRAMLAB_DB_PASSWORD=<valor-generado-arriba>
DIAGRAMLAB_CORS_ALLOWED_ORIGINS=https://tu-host
DIAGRAMLAB_SHARE_BASE_URL=https://tu-host
DIAGRAMLAB_SESSION_SECURE=true
DIAGRAMLAB_TLS_CERT_PATH=./certs/fullchain.pem
DIAGRAMLAB_TLS_KEY_PATH=./certs/privkey.pem
```

`DIAGRAMLAB_DB_URL` no se edita: Compose apunta a `jdbc:postgresql://postgres:5432/...`. Las rutas
de certificados son relativas a `backend/`.

Certificado con Let's Encrypt, antes de arrancar nginx (el modo `standalone` usa el puerto 80):

```bash
sudo apt-get install -y certbot
sudo certbot certonly --standalone -d tu-host

mkdir -p backend/certs
sudo cp /etc/letsencrypt/live/tu-host/fullchain.pem backend/certs/fullchain.pem
sudo cp /etc/letsencrypt/live/tu-host/privkey.pem   backend/certs/privkey.pem
sudo chown "$USER":"$USER" backend/certs/fullchain.pem backend/certs/privkey.pem
chmod 600 backend/certs/privkey.pem
```

## 6. Arranque y verificación

Desde `~/Diagramas`:

```bash
docker compose -f backend/docker-compose.yml --profile prod up -d --build
docker compose -f backend/docker-compose.yml ps
docker compose -f backend/docker-compose.yml logs -f api web
```

Espera a que `postgres`, `api` y `web` estén healthy. Comprobaciones:

```bash
curl -fsS https://tu-host/health                                      # ok
curl -fsS -o /dev/null -w '%{http_code}\n' http://tu-host/             # 301
docker compose -f backend/docker-compose.yml exec -T api \
  curl -fsS http://localhost:8081/actuator/health
```

Después repite la prueba de humo en navegador de `docs/CHECKLIST_RELEASE.md` (sección 3) con un
perfil limpio: registro/login, autosave, share con los tres roles, conflicto de versión y
exportación. nginx propaga `X-Forwarded-For`, `X-Real-IP` y `X-Forwarded-Proto` a la API, pero el
rate limit sigue siendo en memoria por JVM: una sola réplica y un proxy de confianza.

## 7. Pruebas de carga contra el despliegue

Desde tu máquina, no desde la VM:

```bash
DIAGRAMLAB_API_URL=https://tu-host \
DIAGRAMLAB_LOAD_SMOKE=true \
DIAGRAMLAB_UPDATES_PER_ITERATION=1 \
DIAGRAMLAB_NODES=3 \
k6 run load-tests/diagramlab-load.js

DIAGRAMLAB_API_URL=https://tu-host k6 run load-tests/rate-limit.js

DIAGRAMLAB_WS_URL=wss://tu-host/ws \
DIAGRAMLAB_WS_ORIGIN=https://tu-host \
node load-tests/websocket-stomp-check.js
```

La ejecución completa de estrés (50 VUs) y la interpretación de umbrales están en
`docs/PRUEBAS_CARGA.md`. Avisa antes de correrla si el entorno es compartido.

## 8. Operación, actualización y rollback

- Logs: `docker compose -f backend/docker-compose.yml logs -f api web`.
- Backup: sigue `docs/RUNBOOK_DATOS.md` antes de cualquier migración; guarda el dump fuera de la VM.
- Actualización: `git pull`, verifica el commit, vuelve a construir con el mismo comando del
  apartado 6 y repite la verificación. No se hacen despliegues automáticos todavía.
- TLS: renueva con `sudo certbot renew`, vuelve a copiar los dos archivos a `backend/certs/` y
  reinicia `web`. No pegues claves en el repositorio.
- Rollback: para `web` y `api`, vuelve a un tag/commit anterior conocido, reconstruye y, solo si
  hay cambios de esquema, restaura un dump validado según `docs/RUNBOOK_DATOS.md`. Flyway no hace
  downgrade automático.
- Vigilancia: por ahora healthchecks de Compose y logs. El scrape autenticado de
  `/actuator/prometheus` sigue pendiente de verificar; no lo publiques sin autenticación.

Antes de marcar este despliegue como listo deben quedar verdes, con evidencia real: CI del commit
candidato, backup restaurado, TLS válido, prueba de humo, scrape de métricas y firmas de
`docs/CHECKLIST_RELEASE.md`. **Ninguna de esas casillas se da por cumplida aquí.**

## 9. Fase posterior: Cloud Run

Para migrar más adelante, el orden recomendado es:

1. Externalizar la sesión HTTP (Redis/Cloud SQL) o activar session affinity; la cookie `JSESSIONID`
   en memoria no sobrevive a réplicas ni a escalado a cero.
2. Mover el rate limit compartido a un almacén compartido y confiar solo en cabeceras
   `X-Forwarded-For` sobrescritas por un proxy de confianza (DT-15).
3. Adaptar la API al `PORT` que inyecta Cloud Run y comprobar el comportamiento de WebSocket/STOMP
   con timeouts y heartbeats; nginx y su `proxy_read_timeout` desaparecen de esta topología.
4. Configurar CORS, `DIAGRAMLAB_SHARE_BASE_URL` y cookies `Secure` con la URL pública de Cloud Run.
5. Ejecutar de nuevo `docs/PRUEBAS_CARGA.md` y la checklist de release contra la nueva topología.

Cloud Run no es el destino actual: es un ejercicio de refactorización posterior, no una mejora
inmediata mientras el estado siga siendo local a la JVM.
