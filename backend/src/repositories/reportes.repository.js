const conexionBaseDatos = require('../data/db');

/*
 * Repository = solo acceso a datos. Ninguna regla de negocio vive aquí,
 * solo queries. La lógica (¿puede este usuario reportar esto?, ¿qué pasa
 * cuando un admin resuelve un reporte?) vive en reportes.service.js.
 */
const RepositorioReportes = {
  crear: async ({ usuarioReportaId, tipoContenido, contenidoId, motivo, descripcion }) => {
    const { rows } = await conexionBaseDatos.query(
      `INSERT INTO reportes (usuario_reporta_id, tipo_contenido, contenido_id, motivo, descripcion)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tipo_contenido, contenido_id, motivo, estado, creado_en;`,
      [usuarioReportaId, tipoContenido, contenidoId, motivo, descripcion ?? null]
    );
    return rows[0];
  },

  buscarDuplicado: async ({ usuarioReportaId, tipoContenido, contenidoId }) => {
    const { rows } = await conexionBaseDatos.query(
      `SELECT id FROM reportes
       WHERE usuario_reporta_id = $1 AND tipo_contenido = $2 AND contenido_id = $3 AND estado = 'pendiente';`,
      [usuarioReportaId, tipoContenido, contenidoId]
    );
    return rows[0] ?? null;
  },

  listar: async ({ estado = '', tipoContenido = '', limite = 20, desplazamiento = 0 }) => {
    const { rows } = await conexionBaseDatos.query(
      `SELECT
         r.id, r.tipo_contenido, r.contenido_id, r.motivo, r.descripcion,
         r.estado, r.creado_en, r.resuelto_en,
         r.usuario_reporta_id,
         u.email AS reportado_por_email,
         -- Datos para poder navegar directo al contenido reportado desde el
         -- panel de reportes (no aplica a 'usuario'/'mascota', que ya se
         -- navegan directo por su propio id).
         (CASE WHEN r.tipo_contenido = 'publicacion' THEN
            (SELECT p.usuario_id FROM publicaciones p WHERE p.id = r.contenido_id)
          WHEN r.tipo_contenido = 'comentario' THEN
            (SELECT p2.usuario_id FROM comentarios c JOIN publicaciones p2 ON p2.id = c.publicacion_id WHERE c.id = r.contenido_id)
          END) AS contenido_usuario_id,
         (CASE WHEN r.tipo_contenido = 'comentario' THEN
            (SELECT c.publicacion_id FROM comentarios c WHERE c.id = r.contenido_id)
          ELSE r.contenido_id
          END) AS contenido_publicacion_id
       FROM reportes r
       JOIN usuarios u ON u.id = r.usuario_reporta_id
       WHERE ($1::text = '' OR r.estado = $1::text)
         AND ($2::text = '' OR r.tipo_contenido = $2::text)
       ORDER BY r.creado_en DESC
       LIMIT $3 OFFSET $4;`,
      [estado, tipoContenido, limite, desplazamiento]
    );
    return rows;
  },

  contar: async ({ estado = '', tipoContenido = '' }) => {
    const { rows } = await conexionBaseDatos.query(
      `SELECT COUNT(*) FROM reportes
       WHERE ($1::text = '' OR estado = $1::text)
         AND ($2::text = '' OR tipo_contenido = $2::text);`,
      [estado, tipoContenido]
    );
    return Number.parseInt(rows[0].count, 10);
  },

  buscarPorId: async (id) => {
    const { rows } = await conexionBaseDatos.query(`SELECT * FROM reportes WHERE id = $1;`, [id]);
    return rows[0] ?? null;
  },

  // Usado para notificar a todos los administradores cuando llega un reporte nuevo.
  listarIdsAdmins: async () => {
    const { rows } = await conexionBaseDatos.query(`SELECT usuario_id FROM admins;`);
    return rows.map(r => r.usuario_id);
  },

  actualizarEstado: async (id, { estado, adminId }) => {
    const { rows } = await conexionBaseDatos.query(
      `UPDATE reportes
       SET estado = $2, resuelto_por_admin_id = $3, resuelto_en = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, estado, resuelto_en;`,
      [id, estado, adminId]
    );
    return rows[0] ?? null;
  },
};

module.exports = RepositorioReportes;
