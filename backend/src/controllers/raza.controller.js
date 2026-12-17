const ServicioRaza = require('../services/raza.service');
const ControladorRaza = {

  async obtenerRazas(req, res) {
    try {
      const razas = await ServicioRaza.obtenerRazas();
      return res.json(razas);
    } catch (err) { console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

  async obtenerRazaPorId(req, res) {
    try {
      const raza = await ServicioRaza.obtenerRazaPorId(Number.parseInt(req.params.id));
      return res.json(raza);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerRazasPorTipo(req, res) {
    try {
      const razas = await ServicioRaza.obtenerRazasPorTipo(req.params.tipo);
      return res.json(razas);
    } catch (err) { console.error(err);
      return res.status(500).json({ mensaje: err.message });
    }
  },

};

module.exports = ControladorRaza;