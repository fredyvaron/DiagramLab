# Feedback y registro de incidencias — piloto beta de DiagramLab

**Plantilla. Estado: sin sesiones realizadas.** Copia la sección 2 para cada persona y la sección 3
para cada hallazgo. Los formularios y grabaciones con datos personales se guardan **fuera del
repositorio**; aquí solo queda el resumen agregado, sin correos ni nombres.

## 1. Métricas agregadas

Se rellena al cerrar el piloto. No se marca en verde sin evidencia de las sesiones.

| Métrica | Objetivo | Resultado real | Evidencia |
|---|---|---|---|
| Tarea 1 completada sin ayuda en < 10 min | 3/3 | Sin medir | Registros de sesión |
| Tareas 2 y 3 completadas sin ayuda | >= 2/3 | Sin medir | Registros de sesión |
| Roles `VIEWER`/`COMMENTER`/`EDITOR` descritos correctamente | 3/3 | Sin medir | Formularios |
| Facilidad percibida (1–5) | Media >= 4 | Sin medir | Formularios |
| Incidentes S1/S2 abiertos al cierre | 0 | Sin medir | Registro de incidencias |
| Hallazgos S3 con dueño y decisión | 100% | Sin medir | Registro de incidencias |

## 2. Registro de sesión

Copiar una vez por tester.

| Campo | Valor |
|---|---|
| ID de sesión | `<ID_SESION>` |
| Perfil | Técnico / semi-técnico / no técnico |
| Fecha y hora | `<FECHA_Y_HORA>` |
| Facilitador | `<NOMBRE>` |
| Observador | `<NOMBRE>` |
| Navegador y sistema operativo | `<NAVEGADOR_Y_SO>` |
| Consentimiento firmado | Sí / No |
| Grabación aceptada | Sí / No |
| Versión evaluada | `<TAG_O_HASH>` |

### Preguntas antes de empezar

1. ¿Qué herramientas de diagramas has usado antes? `<RESPUESTA>`
2. ¿Qué esperas poder hacer hoy? `<RESPUESTA>`

### Tareas observadas

| Tarea | Éxito | Tiempo | Ayuda recibida | Error literal / observación |
|---|---|---|---|---|
| Crear proyecto y diagrama; guardar | Sí / No / Parcial | `<MINUTOS>` | Sí / No | `<OBSERVACION>` |
| Compartir y probar 3 roles | Sí / No / Parcial | `<MINUTOS>` | Sí / No | `<OBSERVACION>` |
| Comentario, resolución y restaurar versión | Sí / No / Parcial | `<MINUTOS>` | Sí / No | `<OBSERVACION>` |
| Conflicto de versión y exportación JSON/Markdown | Sí / No / Parcial | `<MINUTOS>` | Sí / No | `<OBSERVACION>` |

### Preguntas después de la sesión

1. ¿Qué fue lo más fácil? `<RESPUESTA>`
2. ¿Qué fue lo más difícil o confuso? `<RESPUESTA>`
3. ¿Qué significa para ti cada rol al compartir? `VIEWER: <RESPUESTA> / COMMENTER: <RESPUESTA> / EDITOR: <RESPUESTA>`
4. Si tuvieras que hacerlo otra vez sin ayuda, ¿dónde te bloquearías? `<RESPUESTA>`
5. Facilidad general (1 = muy difícil, 5 = muy fácil): `<PUNTUACIÓN>`
6. ¿Qué cambiarías antes de volver a usarlo? `<RESPUESTA>`

### Cierre de la sesión

- Incidencias abiertas: `<IDS>`
- Evidencia adjunta: `<CAPTURAS_SIN_SECRETOS>`
- ¿Sesión completada? Sí / No / Parcial
- Firma del observador: `<NOMBRE_Y_FECHA>`

## 3. Plantilla de incidencia

Copiar por cada hallazgo. No incluir correos, contraseñas, tokens ni datos de clientes.

| Campo | Valor |
|---|---|
| ID | `<ID_INCIDENCIA>` |
| Sesión | `<ID_SESION>` |
| Fecha y hora | `<FECHA_Y_HORA>` |
| Severidad | S1 / S2 / S3 |
| Tarea afectada | `<TAREA>` |
| Pasos para reproducir | 1. `<PASO>` 2. `<PASO>` 3. `<PASO>` |
| Resultado esperado | `<ESPERADO>` |
| Resultado real / error literal | `<REAL>` |
| ¿Se pudo continuar? | Sí / No / Con alternativa |
| Captura o log sanitizado | `<RUTA_O_DESCRIPCION>` |
| `X-Request-ID` si aplica | `<REQUEST_ID>` |
| Hipótesis de causa | `<CAUSA>` |
| Dueño | `<NOMBRE>` |
| Decisión | Corregir antes del cierre / Diferir con fecha / No corregir |
| Estado | Abierta / En curso / Resuelta / Diferida / Cerrada |
| Verificación de la corrección | `<EVIDENCIA>` |

**Severidades:** **S1** pérdida de datos, fuga de token o acceso indebido; detiene el piloto.
**S2** bloqueo de un flujo crítico sin alternativa; debe resolverse antes del go.
**S3** fricción o error recuperable; requiere dueño y decisión, no necesariamente corrección inmediata.

## 4. Resumen para la reunión de go/no-go

| Ítem | Valor |
|---|---|
| Sesiones completadas | `<N>/3` |
| Incidencias S1 | `<N> (abiertas: <N>)` |
| Incidencias S2 | `<N> (abiertas: <N>)` |
| Incidencias S3 | `<N> (con dueño y decisión: <N>)` |
| Tareas críticas completadas sin ayuda | `<N>/<TOTAL>` |
| Recomendación | Go / No-go |
| Firmas | QA `<NOMBRE>` · Desarrollo `<NOMBRE>` · DevOps `<NOMBRE>` · Producto `<NOMBRE>` |
| Fecha de la decisión | `<FECHA>` |

La recomendación solo se considera válida cuando las firmas y la evidencia están adjuntas en
`docs/CHECKLIST_RELEASE.md`. Un piloto preparado no equivale a un piloto aprobado.
