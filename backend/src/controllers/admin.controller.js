
const ServicioAdministrador = require('../services/admin.service');
const ServicioReportes = require('../services/reportes.service');

const ControladorAdministrador = {

  // Perfil del administrador autenticado.
  obtenerMiPerfil: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerMiPerfilAdministrador(req.user.id);
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  actualizarMiPerfil: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.actualizarMiPerfilAdministrador(
        req.user.id,
        req.body
      );
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Crea un nuevo administrador.
  crearAdministrador: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.crearAdministrador(req.body);
      return res.status(201).json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Estadísticas del sistema.
  obtenerEstadisticas: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerEstadisticas();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message || 'Error al obtener estadísticas'
      });
    }
  },

  obtenerUsuariosPorTipo: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerUsuariosPorTipo();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  obtenerPublicacionesPorMes: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerPublicacionesPorMes();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  obtenerMascotasPorEstado: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerMascotasPorEstado();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  obtenerMejoresRefugios: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerMejoresRefugios();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  obtenerCrecimientoUsuarios: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerCrecimientoUsuarios();
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Gestión de usuarios.
  obtenerUsuarios: async (req, res) => {
    try {
      const { pagina = 1, limite = 20, buscar = '' } = req.query;

      const resultado = await ServicioAdministrador.obtenerUsuarios({
        pagina: Number.parseInt(pagina),
        limite: Number.parseInt(limite),
        buscar,
      });

      return res.json(resultado);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  obtenerUsuarioPorId: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.obtenerUsuarioPorId(
        Number.parseInt(req.params.id)
      );
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  bloquearUsuario: async (req, res) => {
    try {
      await ServicioAdministrador.bloquearUsuario(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Usuario bloqueado' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  desbloquearUsuario: async (req, res) => {
    try {
      await ServicioAdministrador.desbloquearUsuario(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Usuario desbloqueado' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  eliminarUsuario: async (req, res) => {
    try {
      await ServicioAdministrador.eliminarUsuario(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Usuario eliminado' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Gestión de publicaciones.
  obtenerPublicaciones: async (req, res) => {
    try {
      const { pagina = 1, limite = 20, buscar = '' } = req.query;

      const resultado = await ServicioAdministrador.obtenerPublicaciones({
        pagina: Number.parseInt(pagina),
        limite: Number.parseInt(limite),
        buscar,
      });

      return res.json(resultado);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  eliminarPublicacion: async (req, res) => {
    try {
      await ServicioAdministrador.eliminarPublicacion(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Publicación eliminada' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Gestión de mascotas.
  obtenerMascotas: async (req, res) => {
    try {
      const { pagina = 1, limite = 20, estado = '', buscar = '' } = req.query;

      const resultado = await ServicioAdministrador.obtenerMascotas({
        pagina: Number.parseInt(pagina),
        limite: Number.parseInt(limite),
        estado,
        buscar,
      });

      return res.json(resultado);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  eliminarMascota: async (req, res) => {
    try {
      await ServicioAdministrador.eliminarMascota(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Mascota eliminada' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Gestión de reportes (delega en el servicio real de moderación; antes
  // usaba publicaciones_busqueda como sustituto temporal, ya no).
  obtenerReportes: async (req, res) => {
    try {
      const { pagina = 1, limite = 20, estado = '', tipoContenido = '' } = req.query;

      const resultado = await ServicioReportes.listar({
        pagina: Number.parseInt(pagina),
        limite: Number.parseInt(limite),
        estado,
        tipoContenido,
      });

      // Mismo formato que los demás listados del admin: { datos, total, pagina, limite }.
      return res.json({
        datos: resultado.reportes.map(r => ({
          id:              r.id,
          tipoContenido:   r.tipo_contenido,
          contenidoId:     r.contenido_id,
          motivo:          r.motivo,
          descripcion:     r.descripcion,
          estado:          r.estado,
          reportadoPor:    r.reportado_por_email,
          creadoEn:        r.creado_en,
          resueltoEn:      r.resuelto_en,
          // Para poder navegar directo al contenido reportado desde el panel.
          contenidoUsuarioId:      r.contenido_usuario_id,
          contenidoPublicacionId:  r.contenido_publicacion_id,
        })),
        total: resultado.pagination.total,
        pagina: resultado.pagination.page,
        limite: resultado.pagination.limit,
      });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  actualizarEstadoReporte: async (req, res) => {
    try {
      const { estado } = req.body;

      // Acepta tanto los estados nuevos (revisado/descartado) como los
      // viejos (aceptado/rechazado) por si algún cliente viejo aún los manda.
      const mapaEstados = { aceptado: 'revisado', rechazado: 'descartado', revisado: 'revisado', descartado: 'descartado' };
      const estadoNuevo = mapaEstados[estado];
      if (!estadoNuevo) {
        return res.status(400).json({ mensaje: 'Estado inválido' });
      }

      const datos = await ServicioReportes.resolver(req.params.id, {
        estado: estadoNuevo,
        adminId: req.user.id,
        eliminarContenido: false,
      });

      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  eliminarPublicacionReportada: async (req, res) => {
    try {
      await ServicioReportes.resolver(req.params.id, {
        estado: 'revisado',
        adminId: req.user.id,
        eliminarContenido: true,
      });
      return res.json({ mensaje: 'Contenido reportado eliminado' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  // Gestión de lugares pendientes de validación.
  obtenerLugaresPendientes: async (req, res) => {
    try {
      const { pagina = 1, limite = 20 } = req.query;

      const datos = await ServicioAdministrador.obtenerLugaresPendientes({
        pagina: Number.parseInt(pagina),
        limite: Number.parseInt(limite),
      });

      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  verificarLugar: async (req, res) => {
    try {
      const datos = await ServicioAdministrador.verificarLugar(
        Number.parseInt(req.params.id)
      );
      return res.json(datos);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },

  rechazarLugar: async (req, res) => {
    try {
      await ServicioAdministrador.rechazarLugar(Number.parseInt(req.params.id));
      return res.json({ mensaje: 'Solicitud rechazada' });
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({ mensaje: error.message });
    }
  },
};

module.exports = ControladorAdministrador;

