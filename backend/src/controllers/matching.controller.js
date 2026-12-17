const ServicioMatching = require('../services/matching.service');

const ControladorMatching = {

  // GET /matching/candidatas?limit=10
  async obtenerCandidatas(req, res) {
    try {
      const limite = Number.parseInt(req.query.limit) || 10;
      const mascotas = await ServicioMatching.obtenerCandidatas(req.user.id, limite);
      return res.json(mascotas);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // GET /matching/mis-matches
  async obtenerMisMatches(req, res) {
    try {
      const matches = await ServicioMatching.obtenerMisMatches(req.user.id);
      return res.json(matches);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // GET /matching/:id
  async obtenerDetalle(req, res) {
    try {
      const detalle = await ServicioMatching.obtenerDetalle(Number.parseInt(req.params.id));
      return res.json(detalle);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // POST /matching/:id/like
  async darLike(req, res) {
    try {
      const resultado = await ServicioMatching.deslizar(Number.parseInt(req.params.id), req.user.id, 'like');
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // POST /matching/:id/dislike
  async darDislike(req, res) {
    try {
      const resultado = await ServicioMatching.deslizar(Number.parseInt(req.params.id), req.user.id, 'dislike');
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorMatching;
