const ServicioSeguidor = require('../services/seguidor.service');

const ControladorSeguidor = {

  // POST /api/seguidores/:id/seguir
  async seguir(req, res) {
    try {
      const seguidoId = Number.parseInt(req.params.id);
      const resultado = await ServicioSeguidor.seguir(req.user.id, seguidoId);
      return res.status(201).json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // DELETE /api/seguidores/:id/seguir
  async dejarDeSeguir(req, res) {
    try {
      const seguidoId = Number.parseInt(req.params.id);
      await ServicioSeguidor.dejarDeSeguir(req.user.id, seguidoId);
      return res.json({ mensaje: 'Dejaste de seguir a este usuario' });
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // GET /api/seguidores/:id/estado → saber si yo sigo a ese usuario + conteos
  async obtenerEstado(req, res) {
    try {
      const seguidoId = Number.parseInt(req.params.id);
      const resultado = await ServicioSeguidor.obtenerEstado(req.user.id, seguidoId);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

  // GET /api/seguidores/:id/seguidores
  async obtenerSeguidores(req, res) {
    try {
      const pagina = Number.parseInt(req.query.page)  || 1;
      const limite = Number.parseInt(req.query.limit) || 20;
      const resultado = await ServicioSeguidor.obtenerSeguidores(
        Number.parseInt(req.params.id),
        { page: pagina, limit: limite }
      );
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

  // GET /api/seguidores/:id/siguiendo
  async obtenerSiguiendo(req, res) {
    try {
      const pagina = Number.parseInt(req.query.page)  || 1;
      const limite = Number.parseInt(req.query.limit) || 20;
      const resultado = await ServicioSeguidor.obtenerSiguiendo(
        Number.parseInt(req.params.id),
        { page: pagina, limit: limite }
      );
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorSeguidor;
