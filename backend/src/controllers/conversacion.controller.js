const ServicioConversacion = require('../services/conversacion.service');

const ControladorConversacion = {

  async iniciarDirecta(req, res) {
    try {
      const otroUsuarioId = Number.parseInt(req.body.usuarioId);
      if (!otroUsuarioId) return res.status(400).json({ mensaje: 'usuarioId es requerido' });

      const conversacion = await ServicioConversacion.obtenerOCrearDirecta(req.user.id, otroUsuarioId);
      return res.json(conversacion);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async obtenerMias(req, res) {
    try {
      const conversaciones = await ServicioConversacion.obtenerMisConversaciones(req.user.id);
      return res.json(conversaciones);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async obtenerPorId(req, res) {
    try {
      const conversacion = await ServicioConversacion.obtenerPorId(Number.parseInt(req.params.id), req.user.id);
      return res.json(conversacion);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async eliminar(req, res) {
    try {
      const resultado = await ServicioConversacion.eliminarConversacion(Number.parseInt(req.params.id), req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async bloquear(req, res) {
    try {
      const resultado = await ServicioConversacion.bloquearEnConversacion(Number.parseInt(req.params.id), req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  // Bloquear directo por el id del otro usuario (ej. desde su perfil).
  async bloquearUsuario(req, res) {
    try {
      const otroUsuarioId = Number.parseInt(req.body.usuarioId);
      const resultado = await ServicioConversacion.bloquearUsuario(otroUsuarioId, req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async desbloquear(req, res) {
    try {
      const otroUsuarioId = Number.parseInt(req.body.usuarioId);
      const resultado = await ServicioConversacion.desbloquear(otroUsuarioId, req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  // Estado de bloqueo con otro usuario puntual (para el botón del perfil).
  async obtenerEstadoBloqueo(req, res) {
    try {
      const otroUsuarioId = Number.parseInt(req.params.usuarioId);
      const resultado = await ServicioConversacion.obtenerEstadoBloqueo(otroUsuarioId, req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async enviarMensaje(req, res) {
    try {
      const mensaje = await ServicioConversacion.enviarMensaje(Number.parseInt(req.params.id), req.user.id, req.body.contenido);

      // Avisar por WebSocket al otro participante en tiempo real (si el
      // socket server está disponible; en tests o entornos sin sockets no rompe nada).
      req.app.get('socketChat')?.emitirMensajeNuevo(Number.parseInt(req.params.id), mensaje);

      return res.status(201).json(mensaje);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async obtenerMensajes(req, res) {
    try {
      const pagina  = Number.parseInt(req.query.page)  || 1;
      const limite  = Number.parseInt(req.query.limit) || 30;
      const resultado = await ServicioConversacion.obtenerMensajes(Number.parseInt(req.params.id), req.user.id, { page: pagina, limit: limite });
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async buscarMensajes(req, res) {
    try {
      const resultados = await ServicioConversacion.buscarMensajes(Number.parseInt(req.params.id), req.user.id, req.query.q);
      return res.json(resultados);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async editarMensaje(req, res) {
    try {
      const mensaje = await ServicioConversacion.editarMensaje(Number.parseInt(req.params.mensajeId), req.user.id, req.body.contenido);
      req.app.get('socketChat')?.emitirMensajeEditado(mensaje.conversacion_id, mensaje);
      return res.json(mensaje);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async eliminarMensaje(req, res) {
    try {
      const modo = req.query?.modo === 'mi' ? 'mi' : 'todos';
      const resultado = await ServicioConversacion.eliminarMensaje(Number.parseInt(req.params.mensajeId), req.user.id, modo);
      // "Eliminar para mí" no debe avisarle nada al otro participante:
      // solo se notifica por socket cuando de verdad se borró para ambos.
      if (modo === 'todos') {
        req.app.get('socketChat')?.emitirMensajeEliminado(resultado.conversacion_id, resultado.id);
      }
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },

  async vaciarChat(req, res) {
    try {
      const resultado = await ServicioConversacion.vaciarChat(Number.parseInt(req.params.id), req.user.id);
      return res.json(resultado);
    } catch (err) { console.error(err); return res.status(err.status || 500).json({ mensaje: err.message }); }
  },
};

module.exports = ControladorConversacion;
