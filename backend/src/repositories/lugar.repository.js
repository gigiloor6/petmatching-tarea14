const pool = require('../data/db');

const RepositorioLugar = {

  // Registra un nuevo lugar.
  crearLugar: async ({ nombre, descripcion, tipo, latitud, longitud, direccion, telefono, email, sitio_web, usuario_id }) => {
    const { rows } = await pool.query(`INSERT INTO lugares (nombre, descripcion, tipo, latitud, longitud, direccion, telefono, email, sitio_web, usuario_id, creado_en)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
RETURNING *;`, [
      nombre, descripcion || null, tipo || null,
      latitud || null, longitud || null, direccion || null,
      telefono || null, email || null, sitio_web || null, usuario_id,
    ]);
    return rows[0];
  },

  // RC-001: indica el tipo del usuario y si tiene al menos un lugar verificado.
  estadoVerificacionPorUsuario: async (usuario_id) => {
    const { rows } = await pool.query(`SELECT u.tipo_usuario,
       COALESCE(BOOL_OR(l.verificado), FALSE) AS tiene_lugar_verificado
FROM usuarios u
LEFT JOIN lugares l ON l.usuario_id = u.id
WHERE u.id = $1
GROUP BY u.tipo_usuario;`, [usuario_id]);
    return rows[0] || null;
  },

  // Busca un lugar por su identificador.
  obtenerPorId: async (id) => {
    const { rows } = await pool.query(`SELECT * FROM lugares WHERE id = $1;`,[id]);
    return rows[0] || null;
  },

  // Obtiene todos los lugares verificados con paginación.
  obtenerTodos: async ({ limite = 10, desplazamiento = 0 }) => {
    const { rows } = await pool.query(`-- Solo lugares verificados por un administrador.
SELECT l.*, u.email AS email_dueno,
       COALESCE(per.nombres, ref.nombre_refugio, vet.nombre_veterinaria) AS nombre_dueno
FROM lugares l
LEFT JOIN usuarios u ON u.id = l.usuario_id
LEFT JOIN personas per ON per.usuario_id = u.id
LEFT JOIN refugios ref ON ref.usuario_id = u.id
LEFT JOIN veterinarias vet ON vet.usuario_id = u.id
WHERE l.verificado = TRUE
ORDER BY l.nombre ASC
LIMIT $1 OFFSET $2;`, [limite, desplazamiento]);

    return rows;
  },

  // Cuenta la cantidad de lugares verificados.
  contar: async () => {
    const { rows } = await pool.query(`SELECT COUNT(*) FROM lugares WHERE verificado = TRUE;`);
    return Number.parseInt(rows[0].count, 10);
  },

  // Obtiene los lugares filtrados por tipo.
  obtenerPorTipo: async (tipo, { limite = 10, desplazamiento = 0 }) => {
    const { rows } = await pool.query(
      `SELECT * FROM lugares
WHERE tipo = $1
AND verificado = TRUE
ORDER BY nombre ASC
LIMIT $2 OFFSET $3;`,
      [tipo, limite, desplazamiento]
    );

    return rows;
  },

  // Cuenta los lugares de un tipo específico.
  contarPorTipo: async (tipo) => {
    const { rows } = await pool.query(`SELECT COUNT(*) FROM lugares WHERE tipo = $1 AND verificado = TRUE;`, [tipo]);
    return Number.parseInt(rows[0].count, 10);
  },

  // Obtiene todos los lugares verificados para mostrarlos en el mapa.
  obtenerVerificados: async () => {
    const { rows } = await pool.query(`SELECT
  l.id, l.nombre, l.descripcion, l.tipo, l.latitud, l.longitud, l.direccion, l.telefono,
  l.email, l.sitio_web, l.usuario_id, l.creado_en,
  COALESCE(ref.nombre_refugio, vet.nombre_veterinaria) AS nombre_dueno
FROM lugares l
JOIN usuarios u ON u.id = l.usuario_id
LEFT JOIN refugios ref ON ref.usuario_id = l.usuario_id
LEFT JOIN veterinarias vet ON vet.usuario_id = l.usuario_id
WHERE l.verificado = TRUE
AND l.latitud IS NOT NULL
AND l.longitud IS NOT NULL
AND u.estado = 'activo'
ORDER BY l.nombre ASC;`);

    return rows;
  },

  // Actualiza la información de un lugar.
  actualizarLugar: async (id, usuario_id, datos) => {
    const { rows } = await pool.query(`UPDATE lugares
SET nombre      = COALESCE($2, nombre),
    descripcion = COALESCE($3, descripcion),
    tipo        = COALESCE($4, tipo),
    latitud     = COALESCE($5, latitud),
    longitud    = COALESCE($6, longitud),
    direccion   = COALESCE($7, direccion),
    telefono    = COALESCE($8, telefono),
    sitio_web   = COALESCE($9, sitio_web)
WHERE id = $1
AND usuario_id = $10
RETURNING *;`, [
      id,
      datos.nombre || null,
      datos.descripcion || null,
      datos.tipo || null,
      datos.latitud || null,
      datos.longitud || null,
      datos.direccion || null,
      datos.telefono || null,
      datos.sitio_web || null,
      usuario_id,
    ]);

    return rows[0] || null;
  },

  // Elimina un lugar si pertenece al usuario.
  eliminarLugar: async (id, usuario_id) => {
    const { rows } = await pool.query(`DELETE FROM lugares WHERE id = $1 AND usuario_id = $2 RETURNING id;`, [id, usuario_id]);
    return rows[0] || null;
  },
};

module.exports = RepositorioLugar;
