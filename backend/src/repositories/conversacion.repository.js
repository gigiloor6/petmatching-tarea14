const pool = require('../data/db');
const FRAG = require('./_sql-fragments');

const RepositorioConversacion = {

  crear: async (usuarioA, usuarioB, creadoPor) => {
    const u1 = Math.min(usuarioA, usuarioB);
    const u2 = Math.max(usuarioA, usuarioB);
    const { rows } = await pool.query(`INSERT INTO conversaciones (usuario1_id, usuario2_id, creado_por, creado_en)
VALUES ($1, $2, $3, NOW())
RETURNING *;`, [u1, u2, creadoPor]);
    return rows[0];
  },

  buscarPorId: async (id, usuario_id) => {
    const { rows } = await pool.query(`SELECT
    c.id,
    c.usuario1_id,
    c.usuario2_id,
    c.creado_en,
    (SELECT m.contenido  FROM mensajes m WHERE m.conversacion_id = c.id AND m.eliminado = FALSE ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_mensaje,
    (SELECT m.creado_en  FROM mensajes m WHERE m.conversacion_id = c.id AND m.eliminado = FALSE ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_mensaje_en,
    vp.usuario_id      AS otro_usuario_id,
    vp.email           AS otro_email,
    vp.tipo_usuario     AS otro_tipo_usuario,
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS otro_nombre,
    vp.foto_perfil      AS otro_foto,
    EXISTS(
      SELECT 1 FROM bloqueos b
      WHERE b.usuario_bloqueador_id = $2 AND b.usuario_bloqueado_id = vp.usuario_id
    ) AS yo_bloquee_al_otro,
    EXISTS(
      SELECT 1 FROM bloqueos b
      WHERE b.usuario_bloqueador_id = vp.usuario_id AND b.usuario_bloqueado_id = $2
    ) AS el_otro_me_bloqueo
FROM conversaciones c
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = CASE
    WHEN c.usuario1_id = $2 THEN c.usuario2_id
    ELSE c.usuario1_id
END
WHERE c.id = $1;`, [id, usuario_id]);
    return rows[0] || null;
  },

  buscarPorUsuario: async (usuario_id) => {
    const columnaOculta = 'CASE WHEN c.usuario1_id = $1 THEN c.oculta_para_usuario1 ELSE c.oculta_para_usuario2 END';
    const { rows } = await pool.query(`SELECT
    c.id,
    c.usuario1_id,
    c.usuario2_id,
    c.creado_en,
    (SELECT m.contenido FROM mensajes m WHERE m.conversacion_id = c.id AND m.eliminado = FALSE ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_mensaje,
    (SELECT m.creado_en FROM mensajes m WHERE m.conversacion_id = c.id AND m.eliminado = FALSE ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_mensaje_en,
    COALESCE(
        (SELECT SUM(v.no_leidos) FROM ${FRAG.MENSAJES_NO_LEIDOS} v
         WHERE v.conversacion_id = c.id AND v.enviado_por != $1),
        0
    ) AS no_leidos,
    vp.usuario_id      AS otro_usuario_id,
    vp.email           AS otro_email,
    vp.tipo_usuario     AS otro_tipo_usuario,
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS otro_nombre,
    vp.foto_perfil      AS otro_foto,
    EXISTS(
      SELECT 1 FROM bloqueos b
      WHERE b.usuario_bloqueador_id = $1 AND b.usuario_bloqueado_id = vp.usuario_id
    ) AS yo_bloquee_al_otro,
    EXISTS(
      SELECT 1 FROM bloqueos b
      WHERE b.usuario_bloqueador_id = vp.usuario_id AND b.usuario_bloqueado_id = $1
    ) AS el_otro_me_bloqueo
FROM conversaciones c
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = CASE
    WHEN c.usuario1_id = $1 THEN c.usuario2_id
    ELSE c.usuario1_id
END
WHERE (c.usuario1_id = $1 OR c.usuario2_id = $1)
  AND ${columnaOculta} = FALSE
ORDER BY ultimo_mensaje_en DESC NULLS LAST;`, [usuario_id]);
    return rows;
  },

  buscarDirecta: async (usuarioA, usuarioB) => {
    const u1 = Math.min(usuarioA, usuarioB);
    const u2 = Math.max(usuarioA, usuarioB);
    const { rows } = await pool.query(`SELECT id FROM conversaciones
WHERE usuario1_id = LEAST($1::integer, $2::integer)
  AND usuario2_id = GREATEST($1::integer, $2::integer);`, [u1, u2]);
    return rows[0] || null;
  },

  esParticipante: async (conversacion_id, usuario_id) => {
    const { rows } = await pool.query(`SELECT 1 FROM conversaciones
WHERE id = $1
  AND (usuario1_id = $2 OR usuario2_id = $2);`, [conversacion_id, usuario_id]);
    return rows.length > 0;
  },

  // Vuelve a mostrar la conversación (si ya estaba oculta) cuando llega un
  // mensaje nuevo, para que no se "pierda" silenciosamente.
  reactivarParaAmbos: async (conversacion_id) => {
    await pool.query(`UPDATE conversaciones
SET oculta_para_usuario1 = FALSE, oculta_para_usuario2 = FALSE
WHERE id = $1;`, [conversacion_id]);
  },

  // "Eliminar" la conversación es ocultarla solo para quien la elimina.
  ocultarParaUsuario: async (conversacion_id, usuario_id) => {
    const { rows } = await pool.query(`UPDATE conversaciones
SET oculta_para_usuario1 = CASE WHEN usuario1_id = $2 THEN TRUE ELSE oculta_para_usuario1 END,
    oculta_para_usuario2 = CASE WHEN usuario2_id = $2 THEN TRUE ELSE oculta_para_usuario2 END
WHERE id = $1
RETURNING id;`, [conversacion_id, usuario_id]);
    return rows[0] || null;
  },
};

const RepositorioMensaje = {

  crear: async (conversacion_id, usuario_id, contenido) => {
    const { rows } = await pool.query(`INSERT INTO mensajes (conversacion_id, usuario_id, contenido, leido, creado_en)
VALUES ($1, $2, $3, false, NOW())
RETURNING *;`, [conversacion_id, usuario_id, contenido]);
    return rows[0];
  },

  buscarPorId: async (id) => {
    const { rows } = await pool.query(`SELECT * FROM mensajes WHERE id = $1;`, [id]);
    return rows[0] || null;
  },

  buscarPorConversacion: async (conversacion_id, usuario_id, { limit = 30, offset = 0 }) => {
    const { rows } = await pool.query(`SELECT
  m.id, m.conversacion_id, m.usuario_id, m.contenido, m.leido,
  m.editado, m.editado_en, m.eliminado, m.creado_en,
  vp.email,
  vp.foto_perfil,
  vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS autor_nombre
FROM mensajes m
JOIN conversaciones c ON c.id = m.conversacion_id
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = m.usuario_id
WHERE m.conversacion_id = $1
  AND NOT (CASE WHEN c.usuario1_id = $2 THEN m.eliminado_para_usuario1 ELSE m.eliminado_para_usuario2 END)
ORDER BY m.creado_en ASC
LIMIT $3 OFFSET $4;`, [conversacion_id, usuario_id, limit, offset]);
    return rows;
  },

  // Búsqueda por texto dentro de una conversación (mensajes no eliminados).
  buscarPorTexto: async (conversacion_id, usuario_id, texto) => {
    const { rows } = await pool.query(`SELECT
  m.id, m.conversacion_id, m.usuario_id, m.contenido, m.creado_en,
  vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS autor_nombre
FROM mensajes m
JOIN conversaciones c ON c.id = m.conversacion_id
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = m.usuario_id
WHERE m.conversacion_id = $1
  AND m.eliminado = FALSE
  AND NOT (CASE WHEN c.usuario1_id = $2 THEN m.eliminado_para_usuario1 ELSE m.eliminado_para_usuario2 END)
  AND m.contenido ILIKE '%' || $3 || '%'
ORDER BY m.creado_en DESC
LIMIT 50;`, [conversacion_id, usuario_id, texto]);
    return rows;
  },

  contarPorConversacion: async (conversacion_id, usuario_id) => {
    const { rows } = await pool.query(`SELECT COUNT(*) FROM mensajes m
JOIN conversaciones c ON c.id = m.conversacion_id
WHERE m.conversacion_id = $1
  AND NOT (CASE WHEN c.usuario1_id = $2 THEN m.eliminado_para_usuario1 ELSE m.eliminado_para_usuario2 END);`, [conversacion_id, usuario_id]);
    return Number.parseInt(rows[0].count, 10);
  },

  marcarComoLeido: async (conversacion_id, usuario_id) => {
    const { rows } = await pool.query(`UPDATE mensajes
SET leido = true
WHERE conversacion_id = $1 AND usuario_id != $2 AND leido = false
RETURNING id;`, [conversacion_id, usuario_id]);
    return rows;
  },

  contarNoLeidos: async (conversacion_id, usuario_id) => {
    const { rows } = await pool.query(`SELECT COALESCE(SUM(no_leidos), 0) AS count
FROM ${FRAG.MENSAJES_NO_LEIDOS}
WHERE conversacion_id = $1 AND enviado_por != $2;`, [conversacion_id, usuario_id]);
    return Number.parseInt(rows[0].count, 10);
  },

  editar: async (id, usuario_id, contenidoNuevo) => {
    const { rows } = await pool.query(`UPDATE mensajes
SET contenido = $3, editado = TRUE, editado_en = CURRENT_TIMESTAMP
WHERE id = $1 AND usuario_id = $2 AND eliminado = FALSE
RETURNING *;`, [id, usuario_id, contenidoNuevo]);
    return rows[0] || null;
  },

  // Borrado suave: mantiene la fila (así no rompe el hilo ni el conteo
  // del otro participante), pero se muestra como "mensaje eliminado".
  // Nota: la columna "contenido" tiene un CHECK (LENGTH(TRIM(contenido)) > 0),
  // así que NO se puede dejar en '' — se usa un placeholder; el frontend de
  // todas formas nunca lo muestra (revisa el flag "eliminado" primero).
  eliminar: async (id, usuario_id) => {
    const { rows } = await pool.query(`UPDATE mensajes
SET eliminado = TRUE, eliminado_en = CURRENT_TIMESTAMP, contenido = '[Mensaje eliminado]'
WHERE id = $1 AND usuario_id = $2
RETURNING id;`, [id, usuario_id]);
    return rows[0] || null;
  },

  // "Eliminar solo para mí": el mensaje desaparece por completo de mi
  // vista, pero el otro participante lo sigue viendo tal cual.
  eliminarParaMi: async (id, usuario_id) => {
    const { rows } = await pool.query(`UPDATE mensajes m
SET eliminado_para_usuario1 = CASE WHEN c.usuario1_id = $2 THEN TRUE ELSE m.eliminado_para_usuario1 END,
    eliminado_para_usuario2 = CASE WHEN c.usuario2_id = $2 THEN TRUE ELSE m.eliminado_para_usuario2 END
FROM conversaciones c
WHERE m.id = $1 AND m.conversacion_id = c.id
RETURNING m.id;`, [id, usuario_id]);
    return rows[0] || null;
  },

  // "Vaciar chat": igual que eliminarParaMi pero para TODOS los mensajes
  // de la conversación de una sola vez.
  vaciarParaMi: async (conversacion_id, usuario_id) => {
    await pool.query(`UPDATE mensajes m
SET eliminado_para_usuario1 = CASE WHEN c.usuario1_id = $2 THEN TRUE ELSE m.eliminado_para_usuario1 END,
    eliminado_para_usuario2 = CASE WHEN c.usuario2_id = $2 THEN TRUE ELSE m.eliminado_para_usuario2 END
FROM conversaciones c
WHERE m.conversacion_id = $1 AND m.conversacion_id = c.id;`, [conversacion_id, usuario_id]);
  },
};

const RepositorioBloqueo = {
  bloquear: async (bloqueadorId, bloqueadoId) => {
    const { rows } = await pool.query(`INSERT INTO bloqueos (usuario_bloqueador_id, usuario_bloqueado_id)
VALUES ($1, $2)
ON CONFLICT (usuario_bloqueador_id, usuario_bloqueado_id) DO NOTHING
RETURNING *;`, [bloqueadorId, bloqueadoId]);
    return rows[0] || null;
  },

  desbloquear: async (bloqueadorId, bloqueadoId) => {
    await pool.query(`DELETE FROM bloqueos
WHERE usuario_bloqueador_id = $1 AND usuario_bloqueado_id = $2;`, [bloqueadorId, bloqueadoId]);
  },

  // TRUE si cualquiera de los dos bloqueó al otro (bloqueo es unidireccional
  // pero basta con que uno lo haya hecho para impedir mensajes nuevos).
  hayBloqueoEntre: async (usuarioA, usuarioB) => {
    const { rows } = await pool.query(`SELECT 1 FROM bloqueos
WHERE (usuario_bloqueador_id = $1 AND usuario_bloqueado_id = $2)
   OR (usuario_bloqueador_id = $2 AND usuario_bloqueado_id = $1)
LIMIT 1;`, [usuarioA, usuarioB]);
    return rows.length > 0;
  },

  yoLoBloquee: async (bloqueadorId, bloqueadoId) => {
    const { rows } = await pool.query(`SELECT 1 FROM bloqueos
WHERE usuario_bloqueador_id = $1 AND usuario_bloqueado_id = $2;`, [bloqueadorId, bloqueadoId]);
    return rows.length > 0;
  },
};

module.exports = { RepositorioConversacion, RepositorioMensaje, RepositorioBloqueo };
