const ServicioPublicacion = require('../services/publicacion.service');
const Almacenamiento = require('../services/almacenamiento.service');

const ControladorPublicacion = {

  async obtenerMapaBusqueda(req, res) {
    try {
      const filas = await ServicioPublicacion.obtenerMapaBusqueda();
      const datos = filas.map(fila => ({
        id:          fila.publicacion_id,
        usuarioId:   fila.usuario_id,
        nombre:      fila.nombre_mascota || 'Mascota perdida',
        zona:        fila.zona_last_location,
        descripcion: fila.descripcion,
        foto:        fila.foto,
        latitud:     fila.latitud !== null ? Number(fila.latitud) : null,
        longitud:    fila.longitud !== null ? Number(fila.longitud) : null,
        autorNombre: fila.autor_nombre,
        creadoEn:    fila.creado_en,
      }));
      return res.json(datos);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async crearPublicacion(req, res) {
    try {
      const urlBase = `${req.protocol}://${req.get('host')}`;
      // Obtiene la imagen enviada desde el formulario.
      const archivoImagen = req.files?.['imagen']?.[0] || req.files?.['foto']?.[0] || null;
      const imagen = archivoImagen ? await Almacenamiento.subirImagen(archivoImagen, 'pub', req.user.id, urlBase) : null;
      const datos = { ...req.body, imagen };
      const publicacion = await ServicioPublicacion.crearPublicacion(req.user.id, datos);
      return res.status(201).json(normalizarPublicacion(publicacion));
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerPublicaciones(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;
      const resultado = await ServicioPublicacion.obtenerPublicaciones({ pagina, limite }, req.user.id);
      // Ajusta el formato de las publicaciones.
      resultado.posts = resultado.posts.map(normalizarPublicacion);
      return res.json(resultado.posts);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerPublicacionPorId(req, res) {
    try {
      const publicacion = await ServicioPublicacion.obtenerPublicacionPorId(Number.parseInt(req.params.id), req.user.id);
      return res.json(normalizarPublicacion(publicacion));
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerPublicacionesPorUsuario(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;
      const resultado = await ServicioPublicacion.obtenerPublicacionesPorUsuario(Number.parseInt(req.params.usuarioId), { pagina, limite }, req.user.id);
      resultado.posts = resultado.posts.map(normalizarPublicacion);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerPublicacionesPorTipo(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;
      const resultado = await ServicioPublicacion.obtenerPublicacionesPorTipo(req.params.tipo, { pagina, limite }, req.user.id);
      resultado.posts = resultado.posts.map(normalizarPublicacion);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async actualizarPublicacion(req, res) {
    try {
      const publicacionActualizada = await ServicioPublicacion.actualizarPublicacion(Number.parseInt(req.params.id), req.user.id, req.body);
      return res.json(normalizarPublicacion(publicacionActualizada));
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async eliminarPublicacion(req, res) {
    try {
      const esAdmin = req.user.tipoUsuario === 'admin';
      await ServicioPublicacion.eliminarPublicacion(Number.parseInt(req.params.id), req.user.id, esAdmin);
      return res.json({ mensaje: 'Publicación eliminada' });
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async darQuitarLike(req, res) {
    try {
      const resultado = await ServicioPublicacion.darQuitarLike(Number.parseInt(req.params.id), req.user.id);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async agregarComentario(req, res) {
    try {
      const comentario = await ServicioPublicacion.agregarComentario(
        Number.parseInt(req.params.id), req.user.id, req.body.contenido,
        req.body.parent_comentario_id ? Number.parseInt(req.body.parent_comentario_id) : null
      );
      return res.status(201).json(comentario);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async obtenerComentarios(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 20;
      const resultado = await ServicioPublicacion.obtenerComentarios(Number.parseInt(req.params.id), { pagina, limite }, req.user.id);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async eliminarComentario(req, res) {
    try {
      await ServicioPublicacion.eliminarComentario(
        Number.parseInt(req.params.comentarioId), req.user.id, Number.parseInt(req.params.id)
      );
      return res.json({ mensaje: 'Comentario eliminado' });
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },

  async darQuitarLikeComentario(req, res) {
    try {
      const resultado = await ServicioPublicacion.darQuitarLikeComentario(Number.parseInt(req.params.comentarioId), req.user.id);
      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

// Convierte los datos obtenidos de la base de datos al formato de la aplicación.
function normalizarPublicacion(p) {
  if (!p) return null;
  // Convierte el tipo almacenado en la base de datos al utilizado por el frontend.
  const mapaTipos = {
    adopcion: 'mascota',
    campana:  'campana',
    busqueda: 'busqueda',
    general:  'general',
  };
  return {
    id:          p.id,
    usuario_id:  p.usuario_id,
    tipo:        mapaTipos[p.tipo] ?? p.tipo,
    titulo:      p.contenido,   // Se envía como "titulo" porque así lo utiliza el frontend.
    descripcion: p.descripcion ?? null,
    foto:        p.imagen       ?? null,
    creado_en:   p.creado_en,
    // Datos del autor de la publicación.
    autorNombre: p.autor_nombre ?? null,
    autorFoto:   p.foto_perfil  ?? null,
    autorTipo:   p.tipo_usuario ?? null,
    likesCount:       Number(p.likes_count       ?? 0),
    comentariosCount: Number(p.comentarios_count ?? 0),
    liked:            p.ya_dio_like === true,
    // Datos adicionales según el tipo de publicación.
    tipoMascota: p.tipo_mascota ?? null,
    edad:        p.edad !== undefined && p.edad !== null ? Number(p.edad) : null,
    sexo:        p.sexo ?? null,
    raza:        p.raza ?? null,
    zonaPerdida: p.zona_last_location ?? null,
  };
}

module.exports = ControladorPublicacion;
