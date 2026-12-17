const ServicioMascota = require('../services/mascota.service');
const Almacenamiento  = require('../services/almacenamiento.service');

const ControladorMascota = {

  async crearMascota(req, res) {
    try {
      // Multer coloca los campos del formulario en req.body y la imagen en req.file.
      const urlBase = `${req.protocol}://${req.get('host')}`;
      const fotoPrincipal = req.file ? await Almacenamiento.subirImagen(req.file, 'mascota', req.user.id, urlBase) : null;
      const datos = { ...req.body, foto_principal: fotoPrincipal, };
      const mascota = await ServicioMascota.crearMascota(req.user.id, datos);
      return res.status(201).json(mascota);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerMascotas(req, res) {
    try {
      const pagina = Number.parseInt(req.query.page) || 1;
      const limite = Number.parseInt(req.query.limit) || 10;
      const resultado = await ServicioMascota.obtenerMascotas({ pagina, limite, });
      return res.json(resultado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerMascotaPorId(req, res) {
    try {
      const mascota = await ServicioMascota.obtenerMascotaPorId(Number.parseInt(req.params.id));
      return res.json(mascota);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerMisMascotas(req, res) {
    try {
      const mascotas = await ServicioMascota.obtenerMascotasPorUsuario(req.user.id);
      return res.json(mascotas);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerMascotasPorUsuario(req, res) {
    try {
      const mascotas = await ServicioMascota.obtenerMascotasPorUsuario(Number.parseInt(req.params.usuarioId));
      return res.json(mascotas);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async actualizarMascota(req, res) {
    try {
      const urlBase = `${req.protocol}://${req.get('host')}`;
      const fotoPrincipal = req.file ? await Almacenamiento.subirImagen(req.file, 'mascota', req.user.id, urlBase) : undefined;
      const datos = fotoPrincipal ? { ...req.body, foto_principal: fotoPrincipal } : req.body;
      const mascotaActualizada = await ServicioMascota.actualizarMascota(Number.parseInt(req.params.id), req.user.id, datos);
      return res.json(mascotaActualizada);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async eliminarMascota(req, res) {
    try {
      const esAdmin = req.user.tipoUsuario === 'admin';
      await ServicioMascota.eliminarMascota(Number.parseInt(req.params.id), req.user.id, esAdmin);
      return res.json({ mensaje: 'Mascota eliminada' });
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerMascotasPorEstado(req, res) {
    try {
      const pagina = Number.parseInt(req.query.page) || 1;
      const limite = Number.parseInt(req.query.limit) || 10;
      const resultado = await ServicioMascota.obtenerMascotasPorEstado(req.params.estado, { pagina, limite, });
      return res.json(resultado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // Actualiza únicamente el estado de la mascota.
  async actualizarEstadoMascota(req, res) {
    try {
      const { estado } = req.body;
      const estadosValidos = ['disponible', 'adoptada', 'perdida', 'refugio',];
      if (!estado || !estadosValidos.includes(estado)) {
        return res.status(400).json({  mensaje: 'Estado inválido. Usa: disponible, adoptada, perdida, refugio', });
      }
      const mascotaActualizada = await ServicioMascota.actualizarMascota(Number.parseInt(req.params.id), req.user.id, { estado });
      return res.json(mascotaActualizada);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  // Busca mascotas aplicando filtros opcionales.
  async buscarMascotas(req, res) {
    try {
      const textoBusqueda = req.query.q || '';
      const estado = req.query.estado || null;
      const tipo = req.query.tipo || null;
      const pagina = Number.parseInt(req.query.page) || 1;
      const limite = Number.parseInt(req.query.limit) || 12;
      const resultado = await ServicioMascota.buscarMascotas({ textoBusqueda, estado, tipo, pagina, limite, });
      return res.json(resultado);
    } catch (err) { console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorMascota;