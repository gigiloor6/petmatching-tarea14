const pool = require('../data/db');

const RepositorioNotificacion = {

  crear: async (usuario_id, origen_id, tipo, mensaje, publicacion_id = null) => {
    const { rows } = await pool.query(
      `INSERT INTO notificaciones (usuario_id, origen_id, tipo, mensaje, publicacion_id)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;`,
      [usuario_id, origen_id, tipo, mensaje, publicacion_id]
    );
    return rows[0];
  },

  buscarPorUsuario: async (usuario_id, { limit = 20, offset = 0 } = {}) => {
    const { rows } = await pool.query(
      `SELECT
  n.id, n.tipo, n.mensaje, n.leida, n.creado_en, n.publicacion_id,
  u.email AS origen_email,
  COALESCE(per.foto_perfil, ref.foto_perfil, vet.foto_perfil, adm.foto_perfil) AS origen_foto,
  COALESCE(per.nombres || COALESCE(' ' || NULLIF(per.apellidos, ''), ''), ref.nombre_refugio, vet.nombre_veterinaria, adm.nombres || COALESCE(' ' || NULLIF(adm.apellidos, ''), '')) AS origen_nombre
FROM notificaciones n
LEFT JOIN usuarios u   ON u.id = n.origen_id
LEFT JOIN personas per ON per.usuario_id = u.id
LEFT JOIN refugios ref ON ref.usuario_id = u.id
LEFT JOIN veterinarias vet ON vet.usuario_id = u.id
LEFT JOIN admins adm   ON adm.usuario_id = u.id
WHERE n.usuario_id = $1
ORDER BY n.creado_en DESC
LIMIT $2 OFFSET $3;`,
      [usuario_id, limit, offset]
    );
    return rows;
  },

  contarPorUsuario: async (usuario_id) => {
    const { rows } = await pool.query(
      `SELECT COUNT(*) FROM notificaciones WHERE usuario_id = $1;`,
      [usuario_id]
    );
    return Number.parseInt(rows[0].count, 10);
  },

  contarNoLeidas: async (usuario_id) => {
    const { rows } = await pool.query(
      `SELECT COUNT(*) FROM notificaciones WHERE usuario_id = $1 AND leida = FALSE;`,
      [usuario_id]
    );
    return Number.parseInt(rows[0].count, 10);
  },

  marcarComoLeida: async (id, usuario_id) => {
    const { rows } = await pool.query(
      `UPDATE notificaciones
SET leida = TRUE
WHERE id = $1 AND usuario_id = $2
RETURNING *;`,
      [id, usuario_id]
    );
    return rows[0] || null;
  },

  marcarTodasComoLeidas: async (usuario_id) => {
    const { rows } = await pool.query(
      `UPDATE notificaciones
SET leida = TRUE
WHERE usuario_id = $1 AND leida = FALSE
RETURNING id;`,
      [usuario_id]
    );
    return rows.length; // cuántas se marcaron
  },

  eliminar: async (id, usuario_id) => {
    const { rows } = await pool.query(
      `DELETE FROM notificaciones
WHERE id = $1 AND usuario_id = $2
RETURNING id;`,
      [id, usuario_id]
    );
    return rows[0] || null;
  },

  // Usado al quitar un like (a una publicación o a un comentario): borra la
  // notificación de "le gustó tu publicación/comentario" que se había
  // creado al darle like, para que no quede una notificación "fantasma".
  // Se filtra también por "mensaje" porque un like a la publicación y un
  // like a un comentario de esa misma publicación comparten
  // usuario/origen/tipo/publicacion_id, y no queremos borrar el que no es.
  eliminarPorLike: async ({ usuario_id, origen_id, tipo, publicacion_id, mensaje }) => {
    await pool.query(
      `DELETE FROM notificaciones
WHERE usuario_id = $1 AND origen_id = $2 AND tipo = $3
  AND publicacion_id IS NOT DISTINCT FROM $4
  AND mensaje = $5;`,
      [usuario_id, origen_id, tipo, publicacion_id, mensaje]
    );
  },
};

module.exports = RepositorioNotificacion;
