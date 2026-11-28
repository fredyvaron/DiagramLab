# Rate limit en producción: configuración y cambio propuesto

> **Estado: propuesto, NO aplicado.** Fecha: 2026-11-28.
> Este documento describe cómo queda el límite de peticiones de enlaces compartidos en producción y
> un endurecimiento opcional de la cabecera `X-Forwarded-For`. Ninguna línea de código de este
> documento ha sido modificada; la deuda DT-15 sigue abierta en
> `docs/DEUDA_TECNICA_Y_PLAN.md`.

## 1. Comportamiento actual

El filtro `SharedRateLimitFilter` limita **solo** `/api/v1/shared/**` (enlaces públicos), por IP de
cliente, con una ventana deslizante en memoria:

| Parámetro | Variable | Valor por defecto |
|---|---|---|
| Peticiones permitidas | `DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS` | `60` |
| Ventana | `DIAGRAMLAB_SHARE_RATE_LIMIT_WINDOW_SECONDS` | `60` s |

Al superarse responde `429` con cuerpo RFC 7807 y cabecera `Retry-After`.

Fuentes:

- `backend/src/main/resources/application.yml` → `diagramlab.share.rate-limit.*`.
- `backend/src/main/java/com/diagramlab/backend/config/SecurityConfig.java` → bean del filtro.
- `backend/src/main/java/com/diagramlab/backend/module/share/security/SharedRateLimitFilter.java` →
  ventana deslizante, `ConcurrentHashMap` (máx. 10 000 clientes) y lectura de `X-Forwarded-For`.
- `backend/.env.example` y `backend/docker-compose.yml` → los dos valores por defecto son `60`.

### Configuración de producción

En `backend/.env` de la VM (plantilla: `cp backend/.env.example backend/.env`):

```dotenv
SPRING_PROFILES_ACTIVE=prod
DIAGRAMLAB_CORS_ALLOWED_ORIGINS=https://tu-host
DIAGRAMLAB_SHARE_BASE_URL=https://tu-host
DIAGRAMLAB_SESSION_SECURE=true

# Rate limit de enlaces compartidos
DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS=60
DIAGRAMLAB_SHARE_RATE_LIMIT_WINDOW_SECONDS=60
```

`60/60 s` = 60 peticiones por IP en 60 segundos. La petición 61 devuelve `429`.

**El valor `1000` es exclusivo de pruebas** (`.github/workflows/ci.yml`, arranque local del E2E y
`docs/PRUEBAS_CARGA.md`). No debe copiarse al `.env` de producción. La API local actual en el puerto
`8091` se inició con `1000` para E2E; para probar el límite en local hay que reiniciarla sin esa
variable o con `=60`.

## 2. Cambio propuesto: cabecera de confianza en nginx

### Problema

`SharedRateLimitFilter.clientIp()` toma el **primer valor** de `X-Forwarded-For`. Hoy
`frontend/nginx.conf` usa `$proxy_add_x_forwarded_for`, que **añade** la IP real al valor que ya
envió el cliente:

```nginx
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

Un cliente puede enviar `X-Forwarded-For: 198.51.100.7` y aparecer como otra IP, evitando su
contador. Además, el contador vive en memoria de una sola JVM: con varias réplicas el límite no es
global. Ambos puntos son la deuda **DT-15**.

### Cambio concreto

Sobrescribir la cabecera en los tres bloques que proxyan a la API (`/api/`, `= /ws` y `/ws/`):

```diff
--- a/frontend/nginx.conf
+++ b/frontend/nginx.conf
@@ location /api/ { ... }, location = /ws { ... }, location /ws/ { ... }
-        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
+        proxy_set_header X-Forwarded-For $remote_addr;
```

Resultado: el backend lee como IP de cliente la que nginx vio realmente, y el valor enviado por el
navegador se descarta. `X-Real-IP` ya se envía con `$remote_addr` y no necesita cambios.

> Si delante de nginx hubiera otro proxy o balanceador, `$remote_addr` sería la IP de ese proxy:
> en ese caso habría que sustituirlo por la IP real que aporte ese proxy de confianza. El despliegue
> previsto en `docs/DESPLIEGUE_GCP.md` es una sola VM con nginx en el borde, así que `$remote_addr`
> es correcto.

### Lo que NO resuelve

- **No** hace el contador distribuido. Para varias réplicas haría falta Redis o PostgreSQL con una
  clave por IP y ventana; eso sigue siendo DT-15 y queda fuera de este cambio.
- **No** cambia el valor del límite: sigue siendo 60/60.

## 3. Verificación propuesta (antes de marcar DT-15 como cerrada)

El backend **no cambia**: `SharedRateLimitFilterTest` ya cubre la lectura del primer valor de
`X-Forwarded-For`. El endurecimiento se hace en nginx y se verifica así:

1. **Configuración:** añadir un test que lea `frontend/nginx.conf` y falle si aparece
   `$proxy_add_x_forwarded_for` en los bloques `/api/`, `= /ws` o `/ws/`.
2. **Integración en el host desplegado:** reconstruir la imagen web y ejecutar:

   ```bash
   docker compose -f backend/docker-compose.yml --profile prod build api web
   docker compose -f backend/docker-compose.yml --profile prod up -d
   DIAGRAMLAB_API_URL=https://tu-host k6 run load-tests/rate-limit.js
   ```

   Esperado: **60 respuestas `200` y 5 respuestas `429` con `Retry-After`**.
3. **Suplantación:** repetir la sonda enviando `X-Forwarded-For: 198.51.100.7` en todas las
   peticiones. Tras el cambio, el límite debe seguir aplicarse a la IP real (no debe bastar con
   cambiar la cabecera para reiniciar el contador).

## 4. Decisiones y riesgo

| Ítem | Estado |
|---|---|
| Configurar `60/60` en producción | Ya es el valor por defecto; solo hay que no usar `1000`. |
| Cambiar nginx a `$remote_addr` | **Propuesto**, pendiente de aprobación e implementación. |
| Contador compartido entre réplicas | **Pendiente** (DT-15), fuera de este cambio. |
| Verificación contra host público | **Pendiente**: aún no hay VM, IP ni dominio. |

Los puntos 1, 2 y 3 cubren solo la parte de **proxy de confianza** de DT-15. No se debe marcar DT-15
como cerrada hasta que además el contador esté compartido entre réplicas y exista evidencia de
ello. Ver también `docs/CHECKLIST_RELEASE.md` y `docs/PRUEBAS_CARGA.md`.
