const pool = require('../data/db');
const FRAG = require('./_sql-fragments');

const RepositorioPublicacion = {

  // Crea la publicación base + el detalle según tipo en una transacción
  crear: async (usuario_id, tipo, contenido, imagen, detalle) => {
    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const { rows } = await cliente.query(`INSERT INTO publicaciones (usuario_id, tipo, contenido, imagen, creado_en)
VALUES ($1, $2, $3, $4, NOW())
RETURNING *;`, [
        usuario_id, tipo, contenido || null, imagen || null,
      ]);
      const pub = rows[0];

      // Insertar detalle según tipo
      if (tipo === 'adopcion' && detalle) {
        await cliente.query(`INSERT INTO publicaciones_adopcion (publicacion_id, nombre_mascota, tipo_mascota, edad, sexo, raza, descripcion, foto)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING *;`, [
          pub.id,
          detalle.nombre_mascota || null,
          detalle.tipo_mascota   || null,
          detalle.edad           || null,
          detalle.sexo           || null,
          detalle.raza           || null,
          detalle.descripcion    || null,
          detalle.foto           || null,
        ]);
      } else if (tipo === 'busqueda' && detalle) {
        await cliente.query(`INSERT INTO publicaciones_busqueda (publicacion_id, nombre_mascota, zona_last_location, descripcion, foto, latitud, longitud)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING *;`, [
          pub.id,
          detalle.nombre_mascota     || null,
          detalle.zona_last_location || null,
          detalle.descripcion        || null,
          detalle.foto               || null,
          detalle.latitud            || null,
          detalle.longitud           || null,
        ]);
      } else if (tipo === 'campana' && detalle) {
        await cliente.query(`INSERT INTO publicaciones_campana (publicacion_id, titulo_campana, descripcion, foto)
VALUES ($1, $2, $3, $4)
RETURNING *;`, [
          pub.id,
          detalle.titulo_campana || null,
          detalle.descripcion    || null,
          detalle.foto           || null,
        ]);
      }

      await cliente.query('COMMIT');
      return pub;
    } catch (err) {
      await cliente.query('ROLLBACK');
      throw err;
    } finally {
      cliente.release();
    }
  },

  buscarBusquedaConCoordenadas: async () => {
    // Usa vistaPublicaciones (autor ya resuelto) en vez de repetir el
    // COALESCE contra personas/refugios/veterinarias a mano.
    const { rows } = await pool.query(`-- Mascotas perdidas activas con coordenadas, para pintarlas en el mapa.
SELECT
  vp.id AS publicacion_id, vp.usuario_id, vp.creado_en,
  pb.nombre_mascota, pb.zona_last_location, pb.descripcion, pb.foto,
  pb.latitud, pb.longitud,
  vp.autor AS autor_nombre
FROM ${FRAG.PUBLICACIONES} vp
JOIN publicaciones_busqueda pb ON pb.publicacion_id = vp.id
JOIN usuarios u ON u.id = vp.usuario_id
WHERE vp.tipo = 'busqueda'
  AND pb.latitud IS NOT NULL
  AND pb.longitud IS NOT NULL
  AND u.estado = 'activo'
ORDER BY vp.creado_en DESC;`);
    return rows;
  },

  buscarTodas: async ({ limite = 10, desplazamiento = 0, usuarioActualId = null }) => {
    const { rows } = await pool.query(`SELECT
  vp.id, vp.usuario_id, vp.tipo, vp.contenido, vp.imagen,
  vp.likes_count, vp.comentarios_count, vp.creado_en,
  u.email, u.tipo_usuario,
  vp.autor_foto AS foto_perfil,
  vp.autor       AS autor_nombre,
  COALESCE(pa.descripcion, pc.descripcion, pb.descripcion) AS descripcion,
  pa.tipo_mascota, pa.edad, pa.sexo, pa.raza, pb.zona_last_location,
  EXISTS(
    SELECT 1 FROM likes l WHERE l.publicacion_id = vp.id AND l.usuario_id = $3
  ) AS ya_dio_like
FROM ${FRAG.PUBLICACIONES} vp
JOIN usuarios u ON u.id = vp.usuario_id
LEFT JOIN publicaciones_adopcion pa  ON pa.publicacion_id = vp.id
LEFT JOIN publicaciones_campana  pc  ON pc.publicacion_id = vp.id
LEFT JOIN publicaciones_busqueda pb  ON pb.publicacion_id = vp.id
WHERE u.estado = 'activo'
ORDER BY vp.creado_en DESC
LIMIT $1 OFFSET $2;`, [limite, desplazamiento, usuarioActualId]);
    return rows;
  },

  contar: async () => {
    const { rows } = await pool.query(`SELECT COUNT(*)
FROM publicaciones p
JOIN usuarios u ON u.id = p.usuario_id
WHERE u.estado = 'activo';`);
    return Number.parseInt(rows[0].count, 10);
  },

  buscarPorId: async (id, usuarioActualId = null) => {
    const { rows } = await pool.query(`SELECT
  vp.id, vp.usuario_id, vp.tipo, vp.contenido, vp.imagen,
  vp.likes_count, vp.comentarios_count, vp.creado_en,
  u.email, u.tipo_usuario,
  vp.autor_foto AS foto_perfil,
  vp.autor       AS autor_nombre,
  COALESCE(pa.descripcion, pc.descripcion, pb.descripcion) AS descripcion,
  pa.tipo_mascota, pa.edad, pa.sexo, pa.raza, pb.zona_last_location,
  EXISTS(
    SELECT 1 FROM likes l WHERE l.publicacion_id = vp.id AND l.usuario_id = $2
  ) AS ya_dio_like
FROM ${FRAG.PUBLICACIONES} vp
JOIN usuarios u ON u.id = vp.usuario_id
LEFT JOIN publicaciones_adopcion pa  ON pa.publicacion_id = vp.id
LEFT JOIN publicaciones_campana  pc  ON pc.publicacion_id = vp.id
LEFT JOIN publicaciones_busqueda pb  ON pb.publicacion_id = vp.id
WHERE vp.id = $1 AND u.estado = 'activo';`, [id, usuarioActualId]);
    const pub = rows[0];
    if (!pub) return null;

    // Adjuntar detalle según tipo
    if (pub.tipo === 'adopcion') {
      const { rows: d } = await pool.query(`SELECT * FROM publicaciones_adopcion WHERE publicacion_id = $1;`, [id]);
      pub.detalle = d[0] || null;
    } else if (pub.tipo === 'busqueda') {
      const { rows: d } = await pool.query(`SELECT * FROM publicaciones_busqueda WHERE publicacion_id = $1;`, [id]);
      pub.detalle = d[0] || null;
    } else if (pub.tipo === 'campana') {
      const { rows: d } = await pool.query(`SELECT * FROM publicaciones_campana WHERE publicacion_id = $1;`, [id]);
      pub.detalle = d[0] || null;
    }
    return pub;
  },

  buscarPorUsuario: async (usuario_id, { limite = 10, desplazamiento = 0, usuarioActualId = null }) => {
    const { rows } = await pool.query(`SELECT
  vp.id, vp.usuario_id, vp.tipo, vp.contenido, vp.imagen,
  vp.likes_count, vp.comentarios_count, vp.creado_en,
  u.email, u.tipo_usuario,
  vp.autor_foto AS foto_perfil,
  vp.autor       AS autor_nombre,
  COALESCE(pa.descripcion, pc.descripcion, pb.descripcion) AS descripcion,
  pa.tipo_mascota, pa.edad, pa.sexo, pa.raza, pb.zona_last_location,
  EXISTS(
    SELECT 1 FROM likes l WHERE l.publicacion_id = vp.id AND l.usuario_id = $4
  ) AS ya_dio_like
FROM ${FRAG.PUBLICACIONES} vp
JOIN usuarios u ON u.id = vp.usuario_id
LEFT JOIN publicaciones_adopcion pa  ON pa.publicacion_id = vp.id
LEFT JOIN publicaciones_campana  pc  ON pc.publicacion_id = vp.id
LEFT JOIN publicaciones_busqueda pb  ON pb.publicacion_id = vp.id
WHERE vp.usuario_id = $1
  AND u.estado = 'activo'
ORDER BY vp.creado_en DESC
LIMIT $2 OFFSET $3;`, [usuario_id, limite, desplazamiento, usuarioActualId]);
    return rows;
  },

  contarPorUsuario: async (usuario_id) => {
    const { rows } = await pool.query(`SELECT COUNT(*)
FROM publicaciones p
JOIN usuarios u ON u.id = p.usuario_id
WHERE p.usuario_id = $1 AND u.estado = 'activo';`, [usuario_id]);
    return Number.parseInt(rows[0].count, 10);
  },

  buscarPorTipo: async (tipo, { limite = 10, desplazamiento = 0, usuarioActualId = null }) => {
    const { rows } = await pool.query(`SELECT
  vp.id, vp.usuario_id, vp.tipo, vp.contenido, vp.imagen,
  vp.likes_count, vp.comentarios_count, vp.creado_en,
  u.email, u.tipo_usuario,
  vp.autor_foto AS foto_perfil,
  vp.autor       AS autor_nombre,
  COALESCE(pa.descripcion, pc.descripcion, pb.descripcion) AS descripcion,
  pa.tipo_mascota, pa.edad, pa.sexo, pa.raza, pb.zona_last_location,
  EXISTS(
    SELECT 1 FROM likes l WHERE l.publicacion_id = vp.id AND l.usuario_id = $4
  ) AS ya_dio_like
FROM ${FRAG.PUBLICACIONES} vp
JOIN usuarios u ON u.id = vp.usuario_id
LEFT JOIN publicaciones_adopcion pa  ON pa.publicacion_id = vp.id
LEFT JOIN publicaciones_campana  pc  ON pc.publicacion_id = vp.id
LEFT JOIN publicaciones_busqueda pb  ON pb.publicacion_id = vp.id
WHERE vp.tipo = $1
  AND u.estado = 'activo'
ORDER BY vp.creado_en DESC
LIMIT $2 OFFSET $3;`, [tipo, limite, desplazamiento, usuarioActualId]);
    return rows;
  },

  contarPorTipo: async (tipo) => {
    const { rows } = await pool.query(`SELECT COUNT(*)
FROM publicaciones p
JOIN usuarios u ON u.id = p.usuario_id
WHERE p.tipo = $1 AND u.estado = 'activo';`, [tipo]);
    return Number.parseInt(rows[0].count, 10);
  },

  actualizar: async (id, usuario_id, { contenido, imagen }) => {
    const { rows } = await pool.query(`UPDATE publicaciones
SET contenido = COALESCE($2, contenido),
    imagen    = COALESCE($3, imagen)
WHERE id = $1 AND usuario_id = $4
RETURNING *;`, [
      id, contenido || null, imagen || null, usuario_id,
    ]);
    return rows[0] || null;
  },

  // esAdmin=true permite borrar sin importar quién sea el dueño (moderación).
  eliminar: async (id, usuario_id, esAdmin = false) => {
    const { rows } = esAdmin
      ? await pool.query(`DELETE FROM publicaciones WHERE id = $1 RETURNING id;`, [id])
      : await pool.query(`DELETE FROM publicaciones WHERE id = $1 AND usuario_id = $2 RETURNING id;`, [id, usuario_id]);
    return rows[0] || null;
  },

  incrementarLikes: async (id) => {
    await pool.query(`UPDATE publicaciones SET likes_count = likes_count + 1 WHERE id = $1;`, [id]);
  },

  decrementarLikes: async (id) => {
    await pool.query(`UPDATE publicaciones SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = $1;`, [id]);
  },

  incrementarComentarios: async (id) => {
    await pool.query(`UPDATE publicaciones SET comentarios_count = comentarios_count + 1 WHERE id = $1;`, [id]);
  },

  decrementarComentarios: async (id) => {
    await pool.query(`UPDATE publicaciones SET comentarios_count = GREATEST(comentarios_count - 1, 0) WHERE id = $1;`, [id]);
  },
};

const RepositorioLike = {

  alternar: async (publicacion_id, usuario_id) => {
    const existente = await RepositorioLike.buscar(publicacion_id, usuario_id);
    if (existente) {
      await pool.query(`DELETE FROM likes WHERE publicacion_id = $1 AND usuario_id = $2
RETURNING id;`, [publicacion_id, usuario_id]);
      return { liked: false };
    }
    await pool.query(`INSERT INTO likes (publicacion_id, usuario_id, creado_en)
VALUES ($1, $2, NOW())
RETURNING *;`, [publicacion_id, usuario_id]);
    return { liked: true };
  },

  buscar: async (publicacion_id, usuario_id) => {
    const { rows } = await pool.query(`SELECT * FROM likes WHERE publicacion_id = $1 AND usuario_id = $2;`, [publicacion_id, usuario_id]);
    return rows[0] || null;
  },

  buscarPorPublicacion: async (publicacion_id) => {
    // Usa vistaPerfiles en vez del mismo COALESCE de siempre contra las 4 subtablas.
    const { rows } = await pool.query(`SELECT
  l.*,
  vp.email,
  vp.foto_perfil,
  vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre_usuario
FROM likes l
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = l.usuario_id
WHERE l.publicacion_id = $1
ORDER BY l.creado_en DESC;`, [publicacion_id]);
    return rows;
  },

  contar: async (publicacion_id) => {
    // Antes usaba la función SQL fnContarLikes(); ahora es un COUNT directo.
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS total FROM likes WHERE publicacion_id = $1;`, [publicacion_id]);
    return rows[0].total;
  },
};

const RepositorioComentario = {

  crear: async (publicacion_id, usuario_id, contenido, parent_comentario_id = null) => {
    const { rows } = await pool.query(`INSERT INTO comentarios (publicacion_id, usuario_id, contenido, parent_comentario_id, creado_en)
VALUES ($1, $2, $3, $4, NOW())
RETURNING *;`, [publicacion_id, usuario_id, contenido, parent_comentario_id]);
    return rows[0];
  },

  buscarPorPublicacion: async (publicacion_id, { limite = 20, desplazamiento = 0 }, usuarioActualId = null) => {
    const { rows } = await pool.query(`SELECT
  c.id, c.publicacion_id, c.usuario_id, c.contenido, c.parent_comentario_id, c.creado_en,
  vp.email, vp.tipo_usuario,
  vp.foto_perfil,
  vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS autor_nombre,
  COALESCE(cl_count.total, 0)::int AS likes_count,
  EXISTS(
    SELECT 1 FROM comentarios_likes cl WHERE cl.comentario_id = c.id AND cl.usuario_id = $4
  ) AS ya_dio_like
FROM comentarios c
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = c.usuario_id
LEFT JOIN (
  SELECT comentario_id, COUNT(*) AS total FROM comentarios_likes GROUP BY comentario_id
) cl_count ON cl_count.comentario_id = c.id
WHERE c.publicacion_id = $1
ORDER BY c.creado_en ASC
LIMIT $2 OFFSET $3;`, [publicacion_id, limite, desplazamiento, usuarioActualId]);
    return rows;
  },

  contarPorPublicacion: async (publicacion_id) => {
    const { rows } = await pool.query(`SELECT COUNT(*) FROM comentarios WHERE publicacion_id = $1;`, [publicacion_id]);
    return Number.parseInt(rows[0].count, 10);
  },

  buscarPorId: async (id) => {
    const { rows } = await pool.query(`SELECT c.*, u.email
FROM comentarios c
JOIN usuarios u ON u.id = c.usuario_id
WHERE c.id = $1;`, [id]);
    return rows[0] || null;
  },

  // Cuenta cuántas filas se van a borrar si se elimina este comentario:
  // 1 si es una respuesta, o 1 + sus respuestas si es un comentario padre
  // (las respuestas se borran en cascada por la FK ON DELETE CASCADE).
  contarConRespuestas: async (id) => {
    const { rows } = await pool.query(
      `SELECT 1 + (SELECT COUNT(*) FROM comentarios WHERE parent_comentario_id = $1)::int AS total
       FROM comentarios WHERE id = $1;`,
      [id]
    );
    return rows[0]?.total ?? 0;
  },

  eliminar: async (id, usuario_id) => {
    const { rows } = await pool.query(`DELETE FROM comentarios WHERE id = $1 AND usuario_id = $2
RETURNING id;`, [id, usuario_id]);
    return rows[0] || null;
  },
};

const RepositorioComentarioLike = {

  alternar: async (comentario_id, usuario_id) => {
    const existente = await RepositorioComentarioLike.buscar(comentario_id, usuario_id);
    if (existente) {
      await pool.query(`DELETE FROM comentarios_likes WHERE comentario_id = $1 AND usuario_id = $2
RETURNING id;`, [comentario_id, usuario_id]);
      return { liked: false };
    }
    await pool.query(`INSERT INTO comentarios_likes (comentario_id, usuario_id, creado_en)
VALUES ($1, $2, NOW())
RETURNING *;`, [comentario_id, usuario_id]);
    return { liked: true };
  },

  buscar: async (comentario_id, usuario_id) => {
    const { rows } = await pool.query(`SELECT * FROM comentarios_likes WHERE comentario_id = $1 AND usuario_id = $2;`, [comentario_id, usuario_id]);
    return rows[0] || null;
  },

  contar: async (comentario_id) => {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS total FROM comentarios_likes WHERE comentario_id = $1;`, [comentario_id]);
    return rows[0].total;
  },
};

module.exports = { RepositorioPublicacion, RepositorioLike, RepositorioComentario, RepositorioComentarioLike };
