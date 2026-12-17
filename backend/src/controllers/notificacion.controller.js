const ServicioNotificacion = require('../services/notificacion.service');

const ControladorNotificacion = {

  async obtenerMias(req, res) {
    try {
      const pagina  = Number.parseInt(req.query.page)  || 1;
      const limite  = Number.parseInt(req.query.limit) || 20;
      const resultado = await ServicioNotificacion.obtenerMias({
        usuario_id: req.user.id,
        page: pagina,
        limit: limite,
      });
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerContador(req, res) {
    try {
      const resultado = await ServicioNotificacion.obtenerContadorNoLeidas(req.user.id);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

  async marcarLeida(req, res) {
    try {
      const notificacion = await ServicioNotificacion.marcarLeida(
        Number.parseInt(req.params.id),
        req.user.id
      );
      return res.json(notificacion);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async marcarTodasLeidas(req, res) {
    try {
      const resultado = await ServicioNotificacion.marcarTodasLeidas(req.user.id);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

  async eliminar(req, res) {
    try {
      await ServicioNotificacion.eliminar(Number.parseInt(req.params.id), req.user.id);
      return res.json({ mensaje: 'Notificación eliminada' });
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorNotificacion;
