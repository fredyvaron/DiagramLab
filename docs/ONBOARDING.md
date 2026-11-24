# Primeros pasos con DiagramLab

Guía para una persona que entra por primera vez. Los textos de la interfaz están en español;
los nombres internos del código, en inglés.

## 1. Acceso

1. Abre la URL del entorno que te haya facilitado tu equipo.
2. Inicia sesión con tu correo y contraseña. Sin sesión puedes explorar el lienzo local, pero
   **no** podrás guardar en la API, compartir ni colaborar en tiempo real.
3. desde el dashboard, pulsa **Nuevo proyecto** y después **Nuevo diagrama**.

## 2. Tu primer diagrama

1. Elige el tipo: arquitectura de software, clases UML, mapa mental, infraestructura cloud,
   base de datos o genérico.
2. Si el lienzo está vacío y tienes permisos de edición, verás **Cargar ejemplo** en la barra
   superior. Pulsa ese botón para obtener un diagrama completo y editable del tipo elegido.
   - El ejemplo se puede modificar, borrar o deshacer con **Ctrl/Cmd + Z**.
   - El botón desaparece en cuanto el lienzo tiene nodos o conexiones.
   - En un enlace compartido con rol `VIEWER` o `COMMENTER` el botón no está disponible.
3. Sin ejemplo, arrastra nodos desde el panel **Nodos** y únelos arrastrando desde los puntos de
   conexión. Cada nodo y conexión recibe un identificador único automáticamente.
4. Selecciona un elemento para editar sus propiedades en el panel lateral.

Atajos útiles: **Supr** elimina la selección, **Ctrl/Cmd + Z** deshace, **Ctrl/Cmd + Mayús + Z**
rehace, **Mayús + arrastrar** selecciona un área y **Ctrl/Cmd + clic** permite multiselección.

## 3. Guardado y versiones

- El guardado es automático cuando hay sesión. El indicador muestra «Diagrama guardado en la API.»
  cuando el servidor confirma el cambio.
- Si otro usuario guardó después de que tú cargaras el diagrama, aparece el mensaje
  «Otro usuario guardó cambios después de que los cargaras. Recarga o restaura una versión antes de
  volver a guardar.». No vuelvas a guardar sin antes recargar o restaurar una versión.
- **Historial** lista las versiones guardadas y permite restaurar una anterior. El servidor conserva
  un número máximo de snapshots por diagrama.

## 4. Colaboración

- **Compartir** genera un enlace con `#share=<token>`. Cópialo y ábrelo en otro navegador o sesión.
- Los enlaces antiguos con `?share=<token>` siguen funcionando, pero se normalizan al formato con
  fragmento para no enviar el token al servidor.
- Roles:
  - `VIEWER`: solo lectura; el lienzo no admite pan ni edición.
  - `COMMENTER`: puede leer y comentar, pero no editar ni guardar.
  - `EDITOR`: puede editar, guardar y restaurar versiones.
- Los comentarios se crean y resuelven desde el panel **Comentarios**. La presencia en vivo muestra
  quién está abriendo el diagrama; solo está disponible si la API y el WebSocket son accesibles.

## 5. Importación y exportación

- **Importar JSON** acepta documentos exportados por DiagramLab. Si el lienzo tiene contenido, se
  pide confirmación porque el archivo lo reemplaza; la acción se puede deshacer.
- **Exportar** permite descargar JSON, SVG, PNG y una auditoría Markdown. La generación de
  Terraform solo está disponible en diagramas de infraestructura cloud.
- Antes de importar un archivo externo, comprueba que no contenga datos sensibles: su contenido se
  convierte en nodos y texto del diagrama.

## 6. Límites conocidos

- Sin sesión, el trabajo queda solo en el almacenamiento local del navegador.
- Los enlaces compartidos pueden caducar (7 días por defecto) y están limitados a 60 peticiones por
  minuto y dirección IP; si se supera, la API responde `429` con `Retry-After`.
- El límite de peticiones se mantiene en memoria de cada instancia de la API: al reiniciar o escalar
  a varias instancias se reinicia. Es una deuda técnica pendiente (DT-15).
- La edición simultánea depende de la conexión WebSocket; si se pierde, guarda antes de recargar.

## 7. Ayuda operativa

- Despliegue y TLS: `docs/DESPLIEGUE.md`.
- Backup, restore y migraciones: `docs/RUNBOOK_DATOS.md`.
- Puerta de release y prueba de humo: `docs/CHECKLIST_RELEASE.md`.
- Deuda técnica y roadmap: `docs/DEUDA_TECNICA_Y_PLAN.md`.
