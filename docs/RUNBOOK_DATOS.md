# Runbook de datos de DiagramLab

Procedimientos operativos para migraciones, backup y restore de la base de datos.
Todos los comandos se ejecutan desde la carpeta `backend/` salvo indicación contraria.

## 1. Versiones y migraciones

- **PostgreSQL 16**: `backend/docker-compose.yml` usa la imagen `postgres:16-alpine` (base de datos `diagramlab`, usuario `diagramlab`, puerto host `55432` por defecto).
- **Flyway**: integrado mediante `spring-boot-flyway`, `flyway-core` y `flyway-database-postgresql`, con `spring.flyway.locations=classpath:db/migration`. Flyway se ejecuta al arrancar la API, antes de la validación de Hibernate (`spring.jpa.hibernate.ddl-auto=validate`). En el perfil de pruebas además está activo `flyway.validate-on-migrate=true`.
- Hibernate **no crea ni modifica tablas**: `ddl-auto=validate` solo comprueba que el esquema coincida con las entidades. El esquema es propiedad exclusiva de Flyway.

Orden de migraciones:

| Migración | Contenido |
| --- | --- |
| `V1__init.sql` | Tablas `users`, `projects` y `diagrams` con sus índices. |
| `V2__collaboration.sql` | Columna `diagrams.version`, tablas `diagram_versions`, `diagram_comments` y `diagram_shares` con sus índices. El índice de `diagram_versions` **no** era único. |
| `V3__unique_diagram_versions.sql` | Elimina duplicados históricos de `(diagram_id, version_number)` con `ROW_NUMBER() OVER (PARTITION BY diagram_id, version_number ORDER BY created_at DESC, id DESC)`, conservando la fila más reciente, y añade la restricción `uq_diagram_versions_diagram_version UNIQUE (diagram_id, version_number)`. La deduplicación es obligatoria antes de crear el índice único porque, si existen duplicados, la migración fallaría. |

Cargar las variables del entorno (el fichero real `.env` no se versiona; partir de `.env.example`):

```bash
set -a; . ./.env; set +a
```

## 2. Verificación de Flyway y de `ddl-auto=validate`

Historial aplicado (deben aparecer las versiones `1`, `2` y `3` con `success = true`):

```bash
docker compose up -d postgres
docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -c \
  "SELECT installed_rank, version, description, success, installed_on FROM flyway_schema_history ORDER BY installed_rank;"
```

Estructura de la tabla de versiones:

```bash
docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -c \
  "\d diagram_versions"
```

`ddl-auto=validate` es una propiedad de la aplicación, no de PostgreSQL: no se puede consultar con `psql`. Su verificación combina la configuración y el arranque:

```bash
grep -R "ddl-auto" src/main/resources/application*.yml
docker compose up -d api
docker compose logs -f api
```

Si falta una tabla o columna que las entidades esperan, el arranque termina con un error Hibernate `SchemaManagementException`. Para comprobar desde `psql` los objetos que valida Hibernate:

```bash
docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -Atc \
  "SELECT conname FROM pg_constraint WHERE conname = 'uq_diagram_versions_diagram_version';"
```

La salida esperada es `uq_diagram_versions_diagram_version`.

## 3. Backup con `pg_dump -Fc`

El formato personalizado (`-Fc`) es binario y solo se puede restaurar con `pg_restore`:

```bash
mkdir -p backups
docker compose exec -T postgres pg_dump -Fc -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" \
  > "backups/diagramlab_$(date +%F).dump"
```

Listar el contenido del dump sin restaurarlo:

```bash
docker compose exec -T postgres pg_restore -l < backups/diagramlab_AAAA-MM-DD.dump
```

Guardar los dumps fuera del repositorio y con permisos restringidos: contienen datos de usuarios y diagramas.

## 4. Restore en un entorno limpio

1. Detener la API para que no escriba mientras se restaura:

   ```bash
   docker compose stop api
   ```

2. En un entorno **desechable**, crear una instancia vacía. `down -v` borra el volumen `diagramlab_pgdata` y todos sus datos: no ejecutar contra un entorno que deba conservarse.

   ```bash
   docker compose down -v
   docker compose up -d postgres
   docker compose exec -T postgres pg_isready -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME"
   ```

3. Copiar el dump al contenedor y restaurarlo con `pg_restore --clean --if-exists` (esta opción elimina los objetos existentes antes de recrearlos):

   ```bash
   docker compose cp backups/diagramlab_AAAA-MM-DD.dump postgres:/tmp/diagramlab_restore.dump
   docker compose exec -T postgres pg_restore --clean --if-exists --no-owner --no-privileges \
     -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" /tmp/diagramlab_restore.dump
   ```

   El dump incluye `flyway_schema_history`: no lo borres. Si el backup es anterior a V3, Flyway aplicará V3 al arrancar la API; si es posterior, comprobará que las versiones ya aplicadas coinciden. No cambies el contenido de los ficheros de migración ya publicados, porque cambia su checksum.

4. Arrancar la API y revisar los logs de Flyway y Hibernate:

   ```bash
   docker compose up -d api
   docker compose logs -f api
   ```

## 5. Comprobaciones posteriores al restore

Estado de los contenedores y health check de la API:

```bash
docker compose ps
curl -fsS http://localhost:8081/actuator/health
```

Conteo de tablas, historial de migraciones, restricción de unicidad y ausencia de duplicados:

```bash
docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -Atc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = current_schema();"

docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -c \
  "SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;"

docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -Atc \
  "SELECT conname FROM pg_constraint WHERE conname = 'uq_diagram_versions_diagram_version';"

docker compose exec -T postgres psql -U "$DIAGRAMLAB_DB_USER" -d "$DIAGRAMLAB_DB_NAME" -c \
  "SELECT diagram_id, version_number, count(*) FROM diagram_versions GROUP BY diagram_id, version_number HAVING count(*) > 1;"
```

Resultado esperado: health `UP`, las seis tablas de V1/V2 presentes, las tres migraciones correctas, la restricción `uq_diagram_versions_diagram_version` existente y la última consulta sin filas.

## 6. Secretos

No pegar contraseñas reales en este documento, en logs ni en mensajes de incidencias. Usar variables de entorno (`DIAGRAMLAB_DB_NAME`, `DIAGRAMLAB_DB_USER`, `DIAGRAMLAB_DB_PASSWORD`, `DIAGRAMLAB_DB_PORT`) cargadas desde un `.env` local ignorado por Git; en producción, inyectarlas desde el gestor de secretos de la plataforma. El fichero `.env.example` solo contiene valores de ejemplo.
