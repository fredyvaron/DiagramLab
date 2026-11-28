#!/usr/bin/env node
/**
 * Comprobación mínima del handshake WebSocket + STOMP CONNECT.
 * Requiere Node 22 (WebSocket global). No genera métricas de carga: k6 no soporta
 * STOMP de forma nativa, así que este script se ejecuta antes o después de k6.
 *
 *   node load-tests/websocket-stomp-check.js
 *   DIAGRAMLAB_WS_URL=ws://tu-host/ws node load-tests/websocket-stomp-check.js
 */
const url = process.env.DIAGRAMLAB_WS_URL || 'ws://localhost:8081/ws'
const origin = process.env.DIAGRAMLAB_WS_ORIGIN || 'http://localhost:5173'
const shareToken = process.env.DIAGRAMLAB_WS_SHARE_TOKEN || 'ws-smoke-token'
const timeoutMs = Number(process.env.DIAGRAMLAB_WS_TIMEOUT_MS || 5000)

if (typeof WebSocket === 'undefined') {
  console.error('Se necesita Node 22 o superior (WebSocket global).')
  process.exit(1)
}

let finished = false
const socket = new WebSocket(url, { origin })
const timer = setTimeout(() => finish(false, 'timeout esperando CONNECTED'), timeoutMs)

function finish(ok, message) {
  if (finished) return
  finished = true
  clearTimeout(timer)
  console.log(`${ok ? 'OK' : 'FALLO'}: ${message}`)
  if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
    socket.close()
  }
  process.exitCode = ok ? 0 : 1
}

socket.addEventListener('open', () => {
  // El carácter \0 cierra una trama STOMP. CONNECT exige sesión autenticada o
  // un X-Share-Token no vacío; aquí solo comprobamos que el broker responde.
  socket.send(
    `CONNECT\naccept-version:1.2\nheart-beat:10000,10000\nX-Share-Token:${shareToken}\n\n\0`,
  )
})

socket.addEventListener('message', (event) => {
  const frame = typeof event.data === 'string' ? event.data : String(event.data)
  if (frame.startsWith('CONNECTED')) {
    finish(true, `STOMP CONNECTED recibido de ${url}`)
  } else if (frame.startsWith('ERROR')) {
    finish(false, `STOMP ERROR: ${frame.slice(0, 200)}`)
  }
})

socket.addEventListener('error', () => finish(false, `error de conexión con ${url}`))
socket.addEventListener('close', () => finish(false, 'el socket se cerró antes de recibir CONNECTED'))
