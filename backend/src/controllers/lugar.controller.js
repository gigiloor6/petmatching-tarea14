const ServicioLugar = require('../services/lugar.service');

const ControladorLugar = {

  async crearLugar(req, res) {
    try {
      const lugar = await ServicioLugar.crearLugar(req.user.id, req.body);
      return res.status(201).json(lugar);
    } catch (err) {console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerLugares(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;
      const resultado = await ServicioLugar.obtenerLugares({ pagina, limite, });
      return res.json(resultado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerLugarPorId(req, res) {
    try {
      const lugar = await ServicioLugar.obtenerLugarPorId(Number.parseInt(req.params.id));
      return res.json(lugar);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // Obtiene únicamente los lugares que han sido verificados.
  async obtenerLugaresVerificados(req, res) {
    try {
      const lugares = await ServicioLugar.obtenerLugaresVerificados();
      return res.json(lugares);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerLugaresPorTipo(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;
      const resultado = await ServicioLugar.obtenerLugaresPorTipo(req.params.tipo, { pagina, limite });
      return res.json(resultado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async actualizarLugar(req, res) {
    try {
      const lugarActualizado = await ServicioLugar.actualizarLugar(Number.parseInt(req.params.id), req.user.id, req.body);
      return res.json(lugarActualizado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async eliminarLugar(req, res) {
    try {
      await ServicioLugar.eliminarLugar(Number.parseInt(req.params.id), req.user.id);
      return res.json({ mensaje: 'Lugar eliminado' });
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorLugar;