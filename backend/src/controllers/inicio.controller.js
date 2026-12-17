const ServicioInicio = require('../services/inicio.service');

// Convierte una publicación al formato utilizado por el frontend.
function normalizarPublicacion(p) {
  if (!p) return null;

  const mapaTipos = {
    adopcion: 'mascota',
    campana: 'campana',
    busqueda: 'busqueda',
    general: 'general',
  };

  return {
    id: p.id,
    usuario_id: p.usuario_id,
    tipo: mapaTipos[p.tipo] ?? p.tipo,
    titulo: p.contenido ?? null,
    descripcion: p.descripcion ?? null,
    foto: p.imagen ?? null,
    creado_en: p.creado_en,
    // Datos del autor de la publicación.
    autorNombre: p.autor_nombre ?? null,
    autorFoto: p.foto_perfil ?? null,
    autorTipo: p.tipo_usuario ?? null,
    likesCount: Number(p.likes_count ?? 0),
    comentariosCount: Number(p.comentarios_count ?? 0),
  };
}

const ControladorInicio = {

  async obtenerFeed(req, res) {
    try {
      const pagina = Number.parseInt(req.query.pagina) || 1;
      const limite = Number.parseInt(req.query.limite) || 10;

      const resultado = await ServicioInicio.obtenerFeed({
        pagina,
        limite,
      });

      // Ajusta el formato de las publicaciones.
      if (resultado && resultado.posts) {
        resultado.posts = resultado.posts.map(normalizarPublicacion);
      }

      return res.json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(err.status || 500).json({ mensaje: err.message });
    }
  },
};

module.exports = ControladorInicio;