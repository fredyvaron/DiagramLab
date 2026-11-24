# Piloto beta de DiagramLab con usuarios reales

**Estado: preparado, no iniciado.** Este documento define cómo ejecutar la beta cerrada con personas
reales. No se ha invitado a nadie, no hay URL de entorno confirmada y no hay sesiones realizadas.
La beta **no** está declarada y la producción sigue en no-go hasta que se completen las firmas de
`docs/CHECKLIST_RELEASE.md`.

## 1. Objetivo

Validar con 3 personas reales que los flujos críticos se entienden y funcionan sin acompañamiento:

1. Crear un primer diagrama desde cero y guardarlo automáticamente.
2. Compartirlo con los tres roles y entender qué puede hacer cada invitado.
3. Colaborar con comentarios, versiones y resolución de un conflicto de edición.

Hipótesis a comprobar: una persona sin documentación previa puede completar el flujo 1 en menos de
10 minutos, y los roles del share son comprensibles sin explicación del facilitador.

Fuera de alcance: pruebas de carga, política de precios, Azure, exportación PNG/PDF en servidor y cualquier
uso de datos reales de clientes.

## 2. Puertas de entrada

No se invita a usuarios hasta que todas estas casillas tengan evidencia. Si alguna falla, se
reprograma el piloto; no se acepta una excepción verbal.

| Puerta | Evidencia requerida | Estado |
|---|---|---|
| Commit candidato congelado | Tag y hash anotados en la tabla de entorno | Pendiente |
| CI verde en el candidato | 4 jobs, E2E ejecutado, backend sin pruebas omitidas | Pendiente |
| Despliegue beta accesible | HTTPS, `/health` y `/actuator/health` verdes | Pendiente |
| Backup y restore probados | `docs/RUNBOOK_DATOS.md` ejecutado en entorno desechable | Pendiente |
| TLS válido | Certificado real para el host del piloto | Pendiente |
| Prometheus verificado | Scrape autenticado con métricas `diagramlab.http.*` | Pendiente |
| Onboarding revisado | `docs/ONBOARDING.md` leído por una persona del equipo que no desarrolló la UI | Pendiente |
| Consentimientos recibidos | `docs/INVITACION_BETA.md` firmado por cada tester | Pendiente |

La checklist completa está en `docs/CHECKLIST_RELEASE.md`; el detalle de deuda en
`docs/DEUDA_TECNICA_Y_PLAN.md`.

## 3. Entorno y cuentas

Rellenar antes de enviar la invitación. **No pegar contraseñas, tokens ni claves en este fichero.**

| Dato | Valor |
|---|---|
| URL del piloto | `<URL_HTTPS_DEL_PILOTO>` |
| Commit/tag candidato | `<TAG_O_HASH>` |
| Ventana del piloto | `<FECHA_INICIO> — <FECHA_FIN>` |
| Responsable de sesiones (facilitador) | `<NOMBRE>` |
| Observador que toma notas | `<NOMBRE>` |
| DevOps de guardia | `<NOMBRE>` |
| Desarrollador de guardia | `<NOMBRE>` |
| Último backup verificado | `<ID_Y_FECHA>` |
| Cuentas de prueba creadas | 3 (una por tester, sin compartir credenciales) |

Reglas del entorno:

- Usar un entorno de beta aislado de producción, con base de datos propia.
- Cada tester recibe su propia cuenta por un canal privado; nunca en el correo de invitación ni en
  este repositorio.
- Los diagramas del piloto usan datos ficticios. No se pide a nadie que suba información sensible.
- Los enlaces compartidos caducan a los 7 días por defecto. Al cerrar el piloto se revocan y se
  eliminan las cuentas y los diagramas de prueba.
- Si se graba la sesión, hace falta el consentimiento explícito del apartado de grabación.

## 4. Participantes

Objetivo: 3 testers con perfiles distintos.

| Perfil | Qué aporta | Estado |
|---|---|---|
| Técnico, familiar con diagramas | Valida precisión del modelo y exportación | Sin asignar |
| Semi-técnico, usa herramientas web a diario | Valida comprensión de compartir y roles | Sin asignar |
| No técnico, sin experiencia con diagramas | Valida onboarding y claridad de la interfaz | Sin asignar |

Cada sesión dura 50 minutos. Se pide disponibilidad dentro de la ventana del piloto y un navegador
propio con acceso a la URL. No se necesita instalar nada.

## 5. Equipo y responsabilidades

| Rol | Responsabilidad durante el piloto |
|---|---|
| Facilitador | Da la bienvenida, explica el objetivo, cronometra y no resuelve dudas salvo bloqueo >3 minutos. |
| Observador | Registra tiempo por tarea, aciertos, errores literales y capturas sin tokens. |
| QA | Clasifica hallazgos, reproduce incidentes y actualiza el registro de feedback. |
| DevOps | Vigila health, backups, logs y ejecuta rollback si hace falta. |
| Desarrollo | Corrige S1/S2 dentro de la ventana del piloto y documenta la causa. |
| Producto (CEO) | Decide go/no-go con la evidencia de las sesiones y la checklist firmada. |

## 6. Secuencia

| Momento | Acción | Responsable | Evidencia |
|---|---|---|---|
| T-2 días | Congelar commit, preparar cuentas y enviar invitación/consentimiento | Producto + DevOps | Invitaciones enviadas |
| T-1 día | Repetir prueba de humo de `docs/CHECKLIST_RELEASE.md` desde navegador limpio | QA | Humo completado |
| Día 1 | Sesión 1 (perfil técnico) | Facilitador + Observador | Formulario y registro |
| Día 2 | Sesión 2 (perfil semi-técnico) | Facilitador + Observador | Formulario y registro |
| Día 3 | Sesión 3 (perfil no técnico) | Facilitador + Observador | Formulario y registro |
| Cada día | Triaje de 15 min: clasificar hallazgos y decidir corrección | QA + Desarrollo | Registro actualizado |
| Día 5 | Revisión de go/no-go con checklist y métricas | Producto + todos | Firma o no-go documentado |

## 7. Guion de sesión (50 minutos)

Antes de empezar, el facilitador lee el consentimiento y recuerda: «No estamos probando a nadie,
estamos probando el producto; los errores son útiles y no afectan a tu evaluación».

| Minuto | Tarea para la persona | Resultado esperado | Métrica |
|---|---|---|---|
| 0–5 | Bienvenida, consentimiento y preguntas previas del formulario | Consentimiento firmado | Perfil y navegador |
| 5–15 | Crear proyecto y diagrama de arquitectura; usar **Cargar ejemplo** si aparece; cambiar el nombre | Diagrama guardado en la API; badge «Guardado en la API» | Éxito/sin ayuda; tiempo |
| 15–25 | Compartir el diagrama y abrir el enlace en otra pestaña o navegador con tres roles | URL con `#share=`; `VIEWER` no edita, `COMMENTER` comenta, `EDITOR` edita | Roles correctos; comprensión |
| 25–35 | Crear un comentario, resolverlo y restaurar una versión anterior | Comentario visible y versión restaurada | Éxito; errores literales |
| 35–43 | Probar conflicto de versión con dos pestañas, y exportar JSON + auditoría Markdown | Mensaje «Otro usuario guardó cambios…»; descargas correctas | Éxito; capturas |
| 43–50 | Formulario de feedback y preguntas abiertas | Formulario enviado | Puntuación y comentarios |

Regla de observación: no se dan instrucciones adicionales salvo que la persona esté bloqueada más
de 3 minutos. Si se interviene, se anota en el registro que la tarea no fue autónoma.

**Conflicto de versión:** el facilitador abre el mismo diagrama en otra sesión con rol `EDITOR`,
guarda un cambio y pide a la persona que guarde el suyo. No se debe pedir a la persona que provoque
el conflicto sin contexto.

## 8. Métricas y criterios de salida

Propuestas pendientes de aprobación por Producto:

| Métrica | Objetivo |
|---|---|
| Tarea 1 completada sin ayuda | 3/3 personas en menos de 10 minutos |
| Tareas 2 y 3 completadas sin ayuda | Al menos 2/3 personas |
| Comprensión de roles | 3/3 personas describen correctamente `VIEWER`/`COMMENTER`/`EDITOR` |
| Facilidad percibida (1–5) | Media >= 4 |
| Incidentes S1/S2 abiertos al cierre | 0 |
| Hallazgos S3 triados | 100% con dueño y decisión |

Definiciones: **S1** pérdida de datos, fuga de token o acceso indebido; **S2** bloqueo de un flujo
crítico sin alternativa; **S3** fricción o error recuperable. Cualquier S1 detiene el piloto de
inmediato.

**Criterio de go para beta:** todas las puertas de entrada en verde, sesiones completadas, cero
S1/S2 abiertos, hallazgos S3 con decisión y firmas de QA, Desarrollo, DevOps y Producto en
`docs/CHECKLIST_RELEASE.md`. **Criterio de no-go:** cualquier S1/S2 abierto, más del 50% de las
tareas críticas fallidas, o datos/tokens expuestos. Producción requiere además la checklist completa.

## 9. Incidentes y escalado

1. El observador registra el hallazgo con la plantilla de `docs/FEEDBACK_BETA.md` en menos de 15
   minutos.
2. QA reproduce el caso y asigna severidad; S1/S2 se comunican de inmediato al facilitador y a
   DevOps.
3. DevOps decide si se mantiene el entorno, se revierten shares o se ejecuta el rollback de
   `docs/CHECKLIST_RELEASE.md`.
4. Desarrollo corrige o documenta la decisión de no corregir antes del cierre del piloto.
5. No se reparte acceso de producción para «seguir probando»: el piloto termina cuando termina su
   ventana o cuando aparece un S1.

**Señales de parada inmediata:** pérdida de diagramas, token de share visible en logs o URLs de
terceros, acceso con un rol distinto al asignado, o health de API/web en rojo durante una sesión.

## 10. Evidencias a conservar

- Consentimientos firmados y formularios de feedback (uno por tester).
- Registro de sesiones con tiempos, éxitos y errores literales.
- Capturas con tokens, correos y contraseñas redactados.
- Enlace al run de CI del commit candidato y al log de despliegue.
- Salida del scrape de Prometheus y del healthcheck.
- Decisión final firmada o no-go documentado.

Todo se guarda fuera del repositorio si contiene datos personales. En este repositorio solo quedan
las plantillas y el resumen agregado sin nombres ni correos.

## 11. Cierre

Al terminar la ventana: revocar enlaces compartidos, eliminar cuentas y diagramas de prueba,
confirmar que no quedan capturas con secretos, archivar las evidencias y actualizar
`docs/DEUDA_TECNICA_Y_PLAN.md`, `docs/CHECKLIST_RELEASE.md` y `readme.md` con el resultado real.
Ningún documento se marca en verde solo porque el piloto esté «preparado».
