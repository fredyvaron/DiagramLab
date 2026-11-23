# DiagramLab

Plataforma web para crear diagramas de arquitectura de software, UML, mapas conceptuales, procesos,
bases de datos e **infraestructura cloud multi-proveedor**.

El editor existente se conserva intacto: la infraestructura cloud, el modelado UML 2.x y el ERD
relacional se incorporan como motores nuevos (`CLOUD_INFRASTRUCTURE`, `UML_CLASS` extendido y
`DATABASE_ERD`) conviviendo con los motores heredados.

## Stack

- **Frontend**: React 18, TypeScript estricto, Vite 4, `@xyflow/react` 12, Zustand 4,
  Tailwind CSS + shadcn/ui, Vitest.
- **Backend**: Java 21, Spring Boot 4.2, PostgreSQL 16 con `JSONB`, Flyway, Springdoc OpenAPI,
  Security con sesión HTTP (cookie HttpOnly + CSRF), HTTP Basic como compatibilidad y BCrypt.
- **Comunicación**: REST/JSON. El documento completo del diagrama se guarda en `content JSONB`.

## Estructura

```text
Diagramas/
├── backend/                         # API REST, DTOs, seguridad, Flyway y pruebas
├── frontend/
│   ├── public/assets/icons/         # SVG locales: aws/, google-cloud/, generic/
│   └── src/
│       ├── components/auth/         # Diálogo de inicio de sesión y registro
│       ├── components/diagram/      # Canvas, acordeón, paletas, paneles, nodos y aristas
│       ├── features/diagram/        # Catálogos, factory, serialización y validación
│       │   ├── cloud/               # Catálogo cloud, esquemas, iconos, HA y reglas
│       │   ├── uml/                 # Modelo UML 2.x, formato, relaciones y validación
│       │   └── database/            # Modelo ERD, motores, layout, DDL y validación
│       ├── lib/api/                 # Cliente HTTP tipado, auth, proyectos y diagramas
│       ├── pages/                   # Dashboard, diagramas, plantillas y editor
│       ├── store/diagramStore.ts    # Estado, historial undo/redo, API y caché local
│       └── store/authStore.ts       # Sesión HTTP Basic en sessionStorage
├── docs/
└── AGENTS.md
```

## Puesta en marcha

### Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run test       # Vitest
npm run typecheck  # tsc --noEmit
npm run build      # tsc -b && vite build
```

### Backend

```bash
cd backend
cp .env.example .env
docker compose up -d postgres   # solo PostgreSQL, para ejecutar la API con mvn
mvn spring-boot:run
mvn test
```

Para levantar PostgreSQL y la API contenedorizada juntos: `docker compose up -d --build`.

API en `http://localhost:8081`. Swagger UI en `http://localhost:8081/swagger-ui.html`.
El detalle de endpoints, variables de entorno y ejemplos `curl` está en `backend/README.md`.

En desarrollo, Vite proxya `/api` a `http://localhost:8081`, así que el frontend funciona sin
configuración adicional. Para apuntar a otro servidor, define `VITE_API_BASE_URL` (por ejemplo,
`http://localhost:8081/api/v1`). El backend acepta orígenes `http://localhost:5173` y
`http://localhost:4173` por defecto; se pueden reemplazar con
`DIAGRAMLAB_CORS_ALLOWED_ORIGINS` (lista separada por comas). Para sesiones por cookie, el
backend expone `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout` y
`GET /api/v1/auth/csrf`: la cookie de sesión es HttpOnly y las peticiones de escritura con sesión
deben enviar la cabecera `X-XSRF-TOKEN` con el valor devuelto por `/csrf` (o leído de la cookie
legible `XSRF-TOKEN`). HTTP Basic sigue funcionando como compatibilidad para curl y pruebas.

## Motores de diagrama

| Tipo en UI | Motor | Estado |
| --- | --- | --- |
| Arquitectura | `SOFTWARE_ARCHITECTURE` | Existente |
| UML de clases | `UML_CLASS` | Extendido a UML 2.x |
| Mapa conceptual | `MIND_MAP` | Existente |
| Procesos | `GENERIC` | Existente |
| Base de datos | `DATABASE_ERD` | Nuevo |
| Infraestructura cloud | `CLOUD_INFRASTRUCTURE` | Nuevo |

Los proyectos heredados de tipo `database` guardados como `GENERIC` se abren con su motor antiguo;
los nuevos usan `DATABASE_ERD`. El documento no mezcla modelos: los nodos UML guardan `data.uml`,
los nodos ERD guardan `data.erd` y las aristas usan `edge.data.uml` o `edge.data.erd`.

## Infraestructura cloud

### Catálogo tipado

- IDs estables con formato `proveedor.categoría.servicio`, por ejemplo
  `aws.compute.ec2-instance` o `gcp.compute.managed-instance-group`.
- Proveedores: `AWS`, `GOOGLE_CLOUD`, `AZURE` y `GENERIC_INFRASTRUCTURE`.
- 10 categorías: cómputo, redes, balanceo, almacenamiento, bases de datos, integración,
  seguridad, monitorización, límites y lógica.
- Cada definición incluye nombre, descripción, categoría, `nodeType`, capacidades, etiquetas,
  ruta de icono, esquema de propiedades y valores por defecto.
- Búsqueda insensible a mayúsculas y acentos, filtros por proveedor/categoría, favoritos y
  recientes guardados en `localStorage`.
- Inserción por drag al lienzo (`application/diagramlab-cloud-service`) o doble clic.
- Panel de detalle con las propiedades que acepta cada servicio antes de insertarlo.

### Iconos

- 41 SVG de AWS y 40 de Google Cloud descargados localmente desde las fuentes públicas indicadas
  en el historial del proyecto (`weibeld/aws-icons-svg`, `aws.amazon.com/architecture/icons`,
  `danielberto05/google-cloud-public-icons`, `cloud.google.com/icons`).
- 4 SVG neutrales para recursos genéricos; Azure usa el fallback neutral hasta que exista un catálogo propio.
- No se usan emojis ni iconos oficiales inventados. Si un servicio no tiene icono, se muestra un
  fallback neutral conservando su nombre.

### Nodos y propiedades

| `nodeType` | Uso |
| --- | --- |
| `cloudResource` | Recurso computable, red, dato o integración |
| `cloudBoundary` | Región, VPC/VNet, zona de disponibilidad, proyecto |
| `cloudGroup` | Agrupación lógica / administrativa |
| `cloudConnector` | Conectores y puntos de integración lógicos |

- Esquemas dinámicos en `propertySchemas.ts`: texto, número, selección, booleano, etiquetas y
  área de texto, con `required`, `min`, `max`, `options` y texto de ayuda.
- `parentId` modela la **jerarquía espacial** con posiciones relativas.
- `groupIds` modela la **pertenencia administrativa** sin forzar contenedores anidados.
- `collapsed` oculta y restaura descendientes espaciales y administrativos.
- Se persisten nombre, `provider`, `serviceId`, propiedades, `size`, posición, `parentId`,
  `hidden`, `style`, pertenencia a grupos, estado, resumen y número de instancias.

### Alta disponibilidad

Plantillas listas para cargar desde el editor (botones **HA AWS** y **HA GCP**) y desde la galería:

- **AWS**: región, VPC, ALB, Target Group, Auto Scaling Group, Health Check, tres zonas de
  disponibilidad y tres instancias EC2.
- **Google Cloud**: proyecto, región, red, Load Balancer, backend service, Health Check, MIG,
  Instance Template, tres zonas y tres VMs.
- **Genérico**: límite regional y dos servidores con conexión TCP.

Las instancias usan `groupIds` para pertenecer al ASG/MIG aunque estén en zonas distintas, y
relaciones `management` para representar la administración multi-zona.

### Relaciones

Turbo/HTTP/TCP/UDP/gRPC/AMQP/JDBC/WebSocket/Pub-Sub/Message Queue/Private Network/VPN/
Synchronization/Async Communication, más `management` y `logicalGroup` para HA y agrupación.

Cada arista guarda `relationCategory`, protocolo, puerto, dirección, estilo de trazo, color y
animación. La validación comprueba capacidades de los nodos, duplicados, endpoints de base de
datos y origen de relaciones administrativas. El error se muestra en el panel de propiedades.

## UML 2.x

El módulo `features/diagram/uml/` amplía el motor `UML_CLASS` sin reemplazar el editor anterior.

- Elementos: `class`, `interface`, `abstractClass`, `enum`, `enumeration` y `package`.
- Atributos con visibilidad (`+`, `-`, `#`, `~`), nombre, tipo, valor por defecto, `static` y
  `readOnly`.
- Operaciones con visibilidad, parámetros tipados, retorno, `static` y `abstract`.
- Panel con pestañas **General**, **Attributes**, **Methods**, **Relationships** y **Style**.
  Permite crear, editar, reordenar y eliminar atributos y operaciones sin editar texto en el canvas.
- Nodos con tres compartimentos, redimensionado, movimiento, colapso/expansión, auto-size, colores
  y visibilidad de compartimentos. Las interfaces muestran `<<interface>>`, las clases abstractas
  usan cursiva y las enumeraciones muestran sus constantes.
- Relaciones con marcadores SVG dinámicos: `association`, `aggregation` (diamante vacío),
  `composition` (diamante relleno), `inheritance` (triángulo vacío), `implementation` (discontinua
  con triángulo) y `dependency` (discontinua con flecha).
- Cada arista guarda multiplicidad inicial/final, nombre, roles, dirección, extremo agregante y
  estilo de línea. Se admiten `1`, `0..1`, `1..*`, `0..*`, `*`, `n` y `m..n`.
- Los documentos UML antiguos con `attributes`/`methods` en texto se migran en lectura mediante
  `getUmlModel`.

## ERD relacional

El módulo `features/diagram/database/` introduce el motor `DATABASE_ERD` y un componente
`TableNode` propio; **no reutiliza** el nodo de clase UML.

- Elementos: `Database`, `Schema`, `Table`, `View`, `Materialized View`, `Stored Procedure`,
  `Function`, `Trigger` e `Index`.
- Columnas con nombre, tipo, longitud, precisión, escala, PK, FK, nullable, unique, auto increment,
  valor por defecto y descripción.
- Panel para agregar/eliminar columnas, cambiar tipos, marcar PK/FK, crear índices y restricciones,
  y configurar relaciones.
- Relaciones: One to One, One to Many, Many to One, Many to Many, Identifying y Non-identifying,
  con simbología Crow’s Foot, opcionalidad, columnas origen/destino y foreign key.
- Motores: PostgreSQL, MySQL, SQL Server y Oracle. Los tipos de datos se adaptan al motor y se
  convierten al cambiarlo.
- Búsqueda de tablas, agrupación por schema con auto layout, alineación automática, exportación
  SVG/PNG, guardado/restauración JSON y generador inicial de DDL SQL por motor.
- Validación de columnas duplicadas, escala/precisión, índices y restricciones huérfanas, FK no
  marcadas y FK sin relación que las justifique.

## Integración frontend ↔ backend

- Cliente HTTP modular y tipado en `src/lib/api/`: `client.ts` (errores RFC 7807, cookie de sesión
  y CSRF), `auth.ts`, `projects.ts`, `diagrams.ts`, `collaboration.ts` y DTOs en `types.ts`.
- Autenticación: `POST /api/v1/auth/login` crea una sesión HTTP con cookie `HttpOnly` y
  `SameSite=Strict`; `GET /api/v1/auth/me` y `POST /api/v1/auth/logout` completan el ciclo.
  Las escrituras exigen `X-XSRF-TOKEN` (cookie legible `XSRF-TOKEN`). El frontend **no guarda
  contraseñas**: solo conserva el correo en `sessionStorage` para el modo sin conexión. HTTP Basic
  sigue disponible como compatibilidad para `curl` y clientes externos. El registro público usa
  `POST /api/v1/users`.
- Sin sesión, la aplicación funciona en modo local con `localStorage`. Con sesión, el dashboard
  carga proyectos reales, permite crear proyectos y diagramas dentro de un proyecto, y «Mis
  diagramas» lista los documentos guardados con `GET /api/v1/diagrams?projectId=...`.
- Un diagrama nuevo se crea con `createEmptyDiagramDocument`: `nodes: []`, `edges: []`, viewport
  `{x:0, y:0, zoom:1}`, `createdAt`, `updatedAt`, `savedAt`, `schemaVersion: 2`, id único y nombre.
  No se cargan seeds, demos ni plantillas automáticas; las plantillas HA siguen siendo botones
  explícitos en el editor.
- El lienzo vacío muestra «Comienza a construir tu diagrama» y la instrucción de arrastrar un
  componente; el mensaje desaparece al agregar el primer nodo.
- Errores del backend: `ApiError` expone `status`, `problem` y `fieldErrors`; el editor y los
  diálogos muestran el detalle o un mensaje de conexión, con opción de reintentar o iniciar sesión.

## Persistencia y autoguardado

`serializeDiagram` genera un envelope con `version: 1` por compatibilidad y `schemaVersion: 2`.
El snapshot conserva nodos, aristas, posiciones y viewport, incluido `edge.type` (`relation` o
`erdRelation`). `parseDiagram` acepta documentos antiguos sin `schemaVersion` y los marca como
versión `1`; los documentos ERD guardan `metadata.erdEngine` opcional. El backend valida el envelope
(como raíz o dentro de `snapshot`) antes de almacenarlo en `content JSONB`.

- `useAutoSave` aplica un debounce de 1200 ms: un arrastre no genera una petición por movimiento.
  Escribe la caché local de forma síncrona en `pagehide` y al desmontar para no perder cambios.
- Estados visibles: `Guardando...`, `Guardado en la API` / `Guardado localmente`,
  `Cambios sin guardar` y `Error al guardar`. El botón **Guardar** fuerza un guardado inmediato.
- Si falla la API, la caché local se conserva y el diagrama sigue marcado como modificado; el
  botón **Restaurar** recupera la versión de la API o de `localStorage`.

## Colaboración, versiones y permisos

- **Tiempo real**: canal STOMP sobre WebSocket en `/ws` con presencia, cursores y difusión de
  cambios por diagrama (`/topic/diagram/{id}/{presence,cursor,update}`). El backend autoriza cada
  destino: propietario autenticado o enlace compartido vigente. El frontend muestra avatares,
  estado de conexión y cursores de otros usuarios.
- **Modelo de coherencia**: cada diagrama tiene `@Version`; un `PUT` con `expectedVersion`
  desactualizado devuelve `409`. En tiempo real se difunde el documento completo y se aplica con
  comparación de huella para evitar bucles. No es CRDT: conflictos simultáneos se resuelven con
  última versión ganadora y quedan recuperables desde el historial.
- **Historial**: cada actualización guarda un snapshot en `diagram_versions` (máximo 20 por
  diagrama). El diálogo **Versiones** lista y restaura cualquiera de ellos.
- **Comentarios** por diagrama con autor, resolución y borrado; panel **Comentarios** en el editor.
- **Enlaces compartidos** con roles `VIEWER`, `COMMENTER` y `EDITOR`, expiración opcional y
  revocación. Los enlaces públicos bajo `/api/v1/shared/{token}` permiten leer, comentar y, con
  rol `EDITOR`, actualizar sin sesión. El editor detecta `?share=<token>` en la URL.
- Errores uniformes: los 401/403 del filtro de seguridad también son `ProblemDetail` RFC 7807.

## Artefactos ejecutables y auditoría

- **Terraform**: `generateCloudTerraform` convierte el modelo cloud validado en HCL determinista
  (AWS y GCP): `terraform`/`provider`/`variable`, recursos VPC, subred, instancia, grupo de
  seguridad, balanceador, target group, ASG/MIG, base de datos y almacenamiento, con referencias
  por jerarquía y `depends_on`. Los servicios no mapeados se documentan como comentario, nunca
  como HCL inválido. Se ofrece como formato `.tf` en el diálogo de exportación del editor cloud.
- **Auditoría de arquitectura**: `reviewArchitecture` aplica 10 reglas deterministas (HA de bases
  de datos, exposición pública, instancia sin balanceador, balanceador sin health check, storage
  sin cifrar, región ausente, FK ERD, columnas sin tipo, clases UML vacías y nodos huérfanos) y
  produce un informe Markdown descargable desde el botón **Auditoría**.

## Exportar e importar

- Un único botón **Exportar** abre un diálogo con `PNG`, `SVG` y `JSON` y nombre de archivo
  configurable (`toSafeFileName`). PNG y SVG capturan el lienzo real de React Flow con
  `html-to-image`, por lo que conservan formas circulares, colores, iconos, aristas, etiquetas y
  marcadores. Se reencuadra todo el diagrama (no solo el viewport actual) con un margen de 48 px;
  el PNG se rasteriza a 2x. El JSON es el documento original.
- El diálogo permite elegir fondo: **Transparente**, **Blanco** o **Claro** (color del lienzo).
  SVG empieza en transparente para que no aparezca un rectángulo gris que no estaba en el
  diagrama; PNG empieza en claro para conservar la apariencia habitual.
- Justo antes de capturar se limpia la selección y se excluyen los puntos de conexión, de modo
  que ni los anillos del editor ni los handles aparecen en el archivo. La selección se restaura
  después sin crear entradas en el historial ni marcar el diagrama como modificado.
- Las descargas adjuntan el enlace al documento y liberan la URL del objeto después de un tick,
  lo que evita descargas canceladas en algunos navegadores.
- La importación usa `parseDiagramForImport` en modo estricto: valida envelope, ids únicos, tipos,
  posiciones finitas, extremos de conexiones existentes y viewport, y conserva posiciones y
  dimensiones. Cualquier error se muestra en el editor sin reemplazar el diagrama actual.
- El backend ofrece además `GET /api/v1/diagrams/{id}/export/svg?background=transparent|white`:
  SVG vectorial generado en servidor a partir del JSONB, sin necesidad de abrir el editor.
- En motores cloud, el mismo diálogo ofrece `Terraform (.tf)`; en todos los motores ofrece
  `Auditoría (.md)` con vista previa antes de descargar.

## Paleta de acordeones

`AccordionPalette` es el único componente visual de acordeón y se reutiliza en arquitectura, UML,
mapas conceptuales, procesos, ERD y en los cuatro proveedores cloud (AWS, GCP, Azure y genérico).

- Expansión múltiple e independiente con `Set<string>`; todas las categorías empiezan contraídas.
- Chevron `ChevronRight` / `ChevronDown`, hover, separador entre categorías, transición suave y
  cuadrícula de elementos.
- La búsqueda por nombre, servicio, proveedor o categoría expande temporalmente las categorías
  coincidentes y restaura la selección anterior al limpiar el filtro.
- Al insertar con clic o doble clic, `findFreeCenterPosition` desplaza cada nodo en espiral para
  que no se apilen todos en el centro del lienzo.
- Se conservan drag and drop, favoritos, recientes, panel de detalle, filtro por categoría y
  relaciones.

## UX y DevOps

- Modo oscuro con preferencia `light`/`dark`/`system`, atajos `⌘/Ctrl+Z`, `+Shift+Z`, `+Y`, `+S`
  y `+K`, paleta de comandos real, skeletons y preferencias persistidas.
- `focusNode` centra la cámara; los paneles secundarios (Ajustes, Soporte, Planes) tienen acciones
  reales en lugar de marcadores de posición.
- `backend/Dockerfile` multi-stage y `docker-compose.yml` con PostgreSQL 16 + API. Perfiles
  `dev` y `prod`, `.gitignore` raíz y `.github/workflows/ci.yml` (tests, typecheck y build de ambos
  lados). Las rutas se cargan con `React.lazy` y el bundle se divide por proveedor (`react`,
  `canvas`, `ui`, `realtime`).

## Verificación

Estado al cierre de esta entrega:

```text
npm run test       -> 117/117 pruebas frontend OK
npm run typecheck  -> sin errores
npm run build      -> build de producción OK (sin avisos de chunk)
mvn test -B        -> 109 pruebas backend: 98 ejecutadas + 11 omitidas sin Docker
```

Las pruebas de integración con Testcontainers (`backend/src/test/java/.../integration`) se omiten
automáticamente cuando Docker no está disponible y se ejecutan completas en CI.

## Limitaciones conocidas

- Azure tiene proveedor, categorías y modelo de persistencia preparados, pero **no** incluye un
  catálogo oficial completo ni iconos propios.
- El endpoint `POST /export` sigue **preparando** la exportación (documento canónico + nombre
  sugerido). El SVG en servidor ya está implementado; **PNG y PDF en servidor no**. El PNG del
  frontend sigue siendo una captura del canvas montado y depende de que el navegador rasterice
  `foreignObject` (Safari puede limitarse).
- La sincronización en tiempo real difunde documentos completos con control de versión: **no es
  CRDT** y no resuelve ediciones concurrentes carácter a carácter.
- El generador Terraform cubre los servicios principales de AWS/GCP; no valida semántica completa
  del provider (por ejemplo, todos los atributos admitidos por cada recurso) ni genera IaC de Azure.
- El generador DDL es una primera versión: produce `CREATE TABLE` y `ALTER TABLE ... ADD CONSTRAINT`
  por motor, pero no modela aún todos los cambios de esquema, secuencias avanzadas ni migraciones.
- La validación cloud es estructural y semántica básica; no simula despliegues reales ni comprueba
  cotas, IAM o compatibilidad exacta entre versiones de servicios.
- **No hay asistente de IA** ni estimación de costes; la auditoría es determinista y no usa modelos.
- `npm audit` reporta avisos en dependencias de desarrollo (Vite 4, Vitest 0.34, React Router 6).
  Actualizarlas a las líneas principales requiere Node 18+; el entorno local usa Node 16.
- Conviene revisar las licencias de los SVG de terceros antes de una redistribución comercial.
