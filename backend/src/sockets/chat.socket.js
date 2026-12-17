const { Server } = require('socket.io');
const { verificarToken } = require('../jwt/jwt');
const { RepositorioConversacion } = require('../repositories/conversacion.repository');
const { obtenerOrigenesPermitidos } = require('../config/origenes.config');

/*
 * Chat en tiempo real con Socket.io.
 *
 * Cada usuario conectado se une a una sala privada `usuario:<id>` y, al
 * abrir una conversación, también a `conversacion:<id>`. Los eventos HTTP
 * (enviar/editar/eliminar mensaje) siguen pasando por los endpoints REST
 * normales (así el historial y la persistencia no dependen del socket);
 * el socket solo se usa para *avisar* a la otra persona en tiempo real,
 * más los eventos que no necesitan persistirse (escribiendo…, en línea).
 */

/**
 * Ejecuta una operación de sala de Socket.io sin dejar promesas sueltas.
 * socket.join y socket.leave pueden devolver una promesa según el adaptador.
 * Si esa promesa falla, el error se registra en lugar de quedar sin manejar
 * y detener el proceso (RC-011, regla S9383 de SonarQube).
 */
function ejecutarOperacionSala(operacion, descripcion) {
  Promise.resolve(operacion).catch((error) => {
    console.error(`[Chat] No se pudo ${descripcion}:`, error.message);
  });
}

/** Registra los eventos de un socket ya autenticado. */
function registrarEventosSocket(socket) {
  ejecutarOperacionSala(socket.join(`usuario:${socket.usuarioId}`), 'unir al usuario a su sala');

  socket.on('conversacion:unirse', async (conversacionId) => {
    try {
      const esMiembro = await RepositorioConversacion.esParticipante(conversacionId, socket.usuarioId);
      if (!esMiembro) return;
      await socket.join(`conversacion:${conversacionId}`);
    } catch (error) {
      console.error('[Chat] No se pudo unir a la conversación:', error.message);
    }
  });

  socket.on('conversacion:salir', (conversacionId) => {
    ejecutarOperacionSala(socket.leave(`conversacion:${conversacionId}`), 'salir de la conversación');
  });

  // "Escribiendo…" — no se persiste, solo se retransmite a la sala.
  socket.on('conversacion:escribiendo', ({ conversacionId, escribiendo }) => {
    socket.to(`conversacion:${conversacionId}`).emit('conversacion:escribiendo', {
      conversacionId,
      usuarioId: socket.usuarioId,
      escribiendo: !!escribiendo,
    });
  });
}

function inicializarSocketChat(servidorHttp, app) {
  const io = new Server(servidorHttp, {
    cors: {
      origin: obtenerOrigenesPermitidos(),
      credentials: true,
    },
  });

  // Autenticación: el frontend manda el JWT en el handshake (auth.token).
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No autenticado'));
      const datos = verificarToken(token);
      socket.usuarioId = datos.id;
      next();
    } catch {
      next(new Error('Token inválido'));
    }
  });

  io.on('connection', (socket) => registrarEventosSocket(socket));

  // API que usan los controllers para avisar eventos que sí se persistieron
  // vía REST (así el guardado en base de datos no depende de que el socket
  // esté conectado, pero igual se notifica en tiempo real si lo está).
  const socketChat = {
    emitirMensajeNuevo(conversacionId, mensaje) {
      io.to(`conversacion:${conversacionId}`).emit('mensaje:nuevo', mensaje);
    },
    emitirMensajeEditado(conversacionId, mensaje) {
      io.to(`conversacion:${conversacionId}`).emit('mensaje:editado', mensaje);
    },
    emitirMensajeEliminado(conversacionId, mensajeId) {
      io.to(`conversacion:${conversacionId}`).emit('mensaje:eliminado', { id: mensajeId, conversacionId });
    },
  };

  app.set('socketChat', socketChat);
  return io;
}

module.exports = inicializarSocketChat;
module.exports.registrarEventosSocket = registrarEventosSocket;
