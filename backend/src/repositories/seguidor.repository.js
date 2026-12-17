const pool = require('../data/db');

const RepositorioSeguidor = {

  seguir: async (seguidor_id, seguido_id) => {
    const { rows } = await pool.query(
      `INSERT INTO seguidores (seguidor_id, seguido_id)
VALUES ($1, $2)
ON CONFLICT DO NOTHING
RETURNING *;`,
      [seguidor_id, seguido_id]
    );
    return rows[0] || null;
  },

  dejarDeSeguir: async (seguidor_id, seguido_id) => {
    const { rows } = await pool.query(
      `DELETE FROM seguidores
WHERE seguidor_id = $1 AND seguido_id = $2
RETURNING *;`,
      [seguidor_id, seguido_id]
    );
    return rows[0] || null;
  },

  esSeguidor: async (seguidor_id, seguido_id) => {
    const { rows } = await pool.query(
      `SELECT 1 FROM seguidores
WHERE seguidor_id = $1 AND seguido_id = $2
LIMIT 1;`,
      [seguidor_id, seguido_id]
    );
    return rows.length > 0;
  },

  contarSeguidores: async (usuario_id) => {
    const { rows } = await pool.query(
      `SELECT COUNT(*) FROM seguidores WHERE seguido_id = $1;`,
      [usuario_id]
    );
    return Number.parseInt(rows[0].count, 10);
  },

  contarSiguiendo: async (usuario_id) => {
    const { rows } = await pool.query(
      `SELECT COUNT(*) FROM seguidores WHERE seguidor_id = $1;`,
      [usuario_id]
    );
    return Number.parseInt(rows[0].count, 10);
  },

  obtenerSeguidores: async (usuario_id, { limit = 20, offset = 0 } = {}) => {
    const { rows } = await pool.query(
      `SELECT
  u.id,
  u.email,
  u.tipo_usuario AS "tipoUsuario",
  COALESCE(p.nombres || COALESCE(' ' || NULLIF(p.apellidos, ''), ''), r.nombre_refugio, v.nombre_veterinaria, a.nombres || COALESCE(' ' || NULLIF(a.apellidos, ''), '')) AS nombre,
  COALESCE(p.foto_perfil, r.foto_perfil, v.foto_perfil, a.foto_perfil) AS "fotoPerfil",
  s.creado_en AS "seguidoEn"
FROM seguidores s
JOIN usuarios u ON u.id = s.seguidor_id
LEFT JOIN personas p ON p.usuario_id = u.id
LEFT JOIN refugios r ON r.usuario_id = u.id
LEFT JOIN veterinarias v ON v.usuario_id = u.id
LEFT JOIN admins a ON a.usuario_id = u.id
WHERE s.seguido_id = $1
  AND u.estado = 'activo'
ORDER BY s.creado_en DESC
LIMIT $2 OFFSET $3;`,
      [usuario_id, limit, offset]
    );
    return rows;
  },

  obtenerSiguiendo: async (usuario_id, { limit = 20, offset = 0 } = {}) => {
    const { rows } = await pool.query(
      `SELECT
  u.id,
  u.email,
  u.tipo_usuario AS "tipoUsuario",
  COALESCE(p.nombres || COALESCE(' ' || NULLIF(p.apellidos, ''), ''), r.nombre_refugio, v.nombre_veterinaria, a.nombres || COALESCE(' ' || NULLIF(a.apellidos, ''), '')) AS nombre,
  COALESCE(p.foto_perfil, r.foto_perfil, v.foto_perfil, a.foto_perfil) AS "fotoPerfil",
  s.creado_en AS "seguidoEn"
FROM seguidores s
JOIN usuarios u ON u.id = s.seguido_id
LEFT JOIN personas p ON p.usuario_id = u.id
LEFT JOIN refugios r ON r.usuario_id = u.id
LEFT JOIN veterinarias v ON v.usuario_id = u.id
LEFT JOIN admins a ON a.usuario_id = u.id
WHERE s.seguidor_id = $1
  AND u.estado = 'activo'
ORDER BY s.creado_en DESC
LIMIT $2 OFFSET $3;`,
      [usuario_id, limit, offset]
    );
    return rows;
  },
};

module.exports = RepositorioSeguidor;
