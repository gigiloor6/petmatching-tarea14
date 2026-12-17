const conexionBaseDatos = require('../data/db');
const FRAG = require('./_sql-fragments');

const RepositorioAdministrador = {

  // ── Perfil del administrador autenticado ──────────────────────
  obtenerPerfilAdministrador: async (usuarioId) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    a.id,
    a.usuario_id,
    a.nombres,
    a.apellidos,
    u.email,
    a.telefono,
    a.ciudad,
    a.foto_perfil,
    a.bio,
    a.actualizado_en
FROM admins a
JOIN usuarios u ON u.id = a.usuario_id
WHERE a.usuario_id = $1;`, [usuarioId]);
    return filas[0] || null;
  },

  actualizarPerfilAdministrador: async (usuarioId, datos) => {
    const { rows: filas } = await conexionBaseDatos.query(`UPDATE admins
SET
    nombres        = COALESCE($2, nombres),
    apellidos      = COALESCE($3, apellidos),
    telefono       = COALESCE($4, telefono),
    ciudad         = COALESCE($5, ciudad),
    bio            = COALESCE($6, bio),
    foto_perfil    = COALESCE($7, foto_perfil),
    actualizado_en = NOW()
WHERE usuario_id = $1
RETURNING
    id,
    usuario_id,
    nombres,
    apellidos,
    telefono,
    ciudad,
    bio,
    foto_perfil,
    actualizado_en;

-- ══════════════════════════
-- PANEL / ESTADÍSTICAS
-- ══════════════════════════`, [
      usuarioId,
      datos.nombres     || null,
      datos.apellidos   || null,
      datos.telefono    || null,
      datos.ciudad      || null,
      datos.bio         || null,
      datos.fotoPerfil  || null,
    ]);
    return filas[0] || null;
  },

  // ── Estadísticas ───────────────────────────────────────────────
  obtenerEstadisticasPanel: async () => {
    // Antes llamaba a la función SQL fnDashboardStats(), que a su vez
    // contaba "reportes_pendientes" usando publicaciones tipo 'busqueda'
    // como sustituto (el placeholder viejo). Ahora se calcula todo aquí,
    // y reportes_pendientes usa la tabla real "reportes".
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    (SELECT COUNT(*) FROM usuarios)                              AS total_usuarios,
    (SELECT COUNT(*) FROM personas)                              AS total_personas,
    (SELECT COUNT(*) FROM refugios)                              AS total_refugios,
    (SELECT COUNT(*) FROM veterinarias)                          AS total_veterinarias,
    (SELECT COUNT(*) FROM admins)                                AS total_admins,
    (SELECT COUNT(*) FROM publicaciones)                         AS total_publicaciones,
    (SELECT COUNT(*) FROM mascotas)                              AS total_mascotas,
    (SELECT COUNT(*) FROM mascotas WHERE estado = 'adoptada')    AS total_adoptadas,
    (SELECT COUNT(*) FROM reportes WHERE estado = 'pendiente')   AS reportes_pendientes;`);
    return filas[0];
  },

  obtenerUsuariosPorTipo: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    tipo_usuario::text AS tipo,
    COUNT(*) AS total
FROM usuarios
GROUP BY tipo_usuario
ORDER BY total DESC;`);
    return filas;
  },

  obtenerPublicacionesPorMes: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    TO_CHAR(DATE_TRUNC('month', creado_en), 'Mon YYYY') AS mes,
    COUNT(*) AS total
FROM publicaciones
WHERE creado_en >= NOW() - INTERVAL '6 months'
GROUP BY DATE_TRUNC('month', creado_en)
ORDER BY DATE_TRUNC('month', creado_en);`);
    return filas;
  },

  obtenerMascotasPorEstado: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    estado::text AS estado,
    COUNT(*) AS total
FROM mascotas
GROUP BY estado
ORDER BY total DESC;`);
    return filas;
  },


  obtenerMejoresRefugios: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre,
    COUNT(m.id) AS total
FROM mascotas m
JOIN ${FRAG.PERFILES} vp ON vp.usuario_id = m.usuario_id
GROUP BY vp.usuario_id, vp.nombre_principal, vp.apellidos
ORDER BY total DESC
LIMIT 10;`);
    return filas;
  },

  obtenerCrecimientoUsuarios: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    TO_CHAR(DATE_TRUNC('month', creado_en), 'Mon YYYY') AS fecha,
    COUNT(*) AS total
FROM usuarios
WHERE creado_en >= NOW() - INTERVAL '6 months'
GROUP BY DATE_TRUNC('month', creado_en)
ORDER BY DATE_TRUNC('month', creado_en);

-- ══════════════════════════
-- USUARIOS
-- ══════════════════════════`);
    return filas;
  },

  // ── Usuarios (usa vistaPerfiles en vez de repetir el COALESCE x4) ──
  obtenerTodosUsuarios: async (buscar = '', limite = 20, desplazamiento = 0) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    vp.usuario_id AS id,
    vp.email,
    vp.tipo_usuario,
    vp.creado_en,
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre,
    vp.ciudad,
    vp.foto_perfil,
    u.estado
FROM ${FRAG.PERFILES} vp
JOIN usuarios u ON u.id = vp.usuario_id
WHERE (
    $1 = '' OR
    vp.email ILIKE '%' || $1 || '%' OR
    (vp.nombre_principal || ' ' || COALESCE(vp.apellidos, '')) ILIKE '%' || $1 || '%'
)
ORDER BY vp.creado_en DESC
LIMIT $2 OFFSET $3;`, [buscar, limite, desplazamiento]);
    return filas;
  },

  contarTodosUsuarios: async (buscar = '') => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT COUNT(*)
FROM ${FRAG.PERFILES} vp
WHERE (
    $1 = '' OR
    vp.email ILIKE '%' || $1 || '%' OR
    (vp.nombre_principal || ' ' || COALESCE(vp.apellidos, '')) ILIKE '%' || $1 || '%'
);`, [buscar]);
    return Number.parseInt(filas[0].count, 10);
  },

  obtenerUsuarioPorId: async (id) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    vp.usuario_id AS id,
    vp.email,
    vp.tipo_usuario,
    vp.creado_en,
    u.estado,
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre,
    vp.ciudad,
    vp.foto_perfil
FROM ${FRAG.PERFILES} vp
JOIN usuarios u ON u.id = vp.usuario_id
WHERE vp.usuario_id = $1;`, [id]);
    return filas[0] || null;
  },

  // Antes usaba el procedimiento almacenado spCambiarEstadoUsuario (que
  // solo validaba que el estado fuera 'activo'/'bloqueado' — ya fijo en
  // el propio código aquí, así que la validación extra no hacía falta).
  bloquearUsuario:     async (id) => { await conexionBaseDatos.query(`UPDATE usuarios SET estado = 'bloqueado' WHERE id = $1;`, [id]); },
  desbloquearUsuario:  async (id) => { await conexionBaseDatos.query(`UPDATE usuarios SET estado = 'activo' WHERE id = $1;`,    [id]); },
  eliminarUsuario:     async (id) => { await conexionBaseDatos.query(`DELETE FROM usuarios WHERE id = $1;

-- ══════════════════════════
-- PUBLICACIONES
-- ══════════════════════════`,  [id]); },

  // ── Publicaciones (usa vistaPublicaciones) ──────────────────────
  obtenerTodasPublicaciones: async (buscar = '', limite = 20, desplazamiento = 0) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    vp.id,
    vp.usuario_id,
    vp.tipo::text   AS tipo_publicacion,
    vp.contenido,
    vp.imagen,
    vp.likes_count,
    vp.comentarios_count,
    vp.creado_en,
    vp.autor
FROM ${FRAG.PUBLICACIONES} vp
WHERE (
    $1 = '' OR
    vp.contenido ILIKE '%' || $1 || '%' OR
    vp.autor     ILIKE '%' || $1 || '%'
)
ORDER BY vp.creado_en DESC
LIMIT $2 OFFSET $3;`, [buscar, limite, desplazamiento]);
    return filas;
  },

  contarTodasPublicaciones: async (buscar = '') => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT COUNT(*)
FROM ${FRAG.PUBLICACIONES} vp
WHERE (
    $1 = '' OR
    vp.contenido ILIKE '%' || $1 || '%' OR
    vp.autor     ILIKE '%' || $1 || '%'
);`, [buscar]);
    return Number.parseInt(filas[0].count, 10);
  },

  eliminarPublicacion: async (id) => { await conexionBaseDatos.query(`DELETE FROM publicaciones WHERE id = $1;


-- ══════════════════════════
-- MASCOTAS
-- ══════════════════════════`, [id]); },

  // ── Mascotas (usa vistaMascotas) ─────────────────────────────────
  obtenerTodasMascotas: async (estado = '', buscar = '', limite = 20, desplazamiento = 0) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    vm.id,
    vm.nombre,
    vm.raza_nombre  AS tipo_mascota,
    vm.sexo::text   AS sexo,
    vm.edad,
    vm.estado::text AS estado,
    vm.creado_en,
    vm.dueno_nombre AS refugio_nombre
FROM ${FRAG.MASCOTAS} vm
WHERE ($1 = '' OR vm.estado::text = $1)
  AND (
    $2 = '' OR
    vm.nombre       ILIKE '%' || $2 || '%' OR
    vm.raza_nombre  ILIKE '%' || $2 || '%' OR
    vm.dueno_nombre ILIKE '%' || $2 || '%'
  )
ORDER BY vm.creado_en DESC
LIMIT $3 OFFSET $4;`, [estado, buscar, limite, desplazamiento]);
    return filas;
  },

  contarTodasMascotas: async (estado = '', buscar = '') => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT COUNT(*)
FROM ${FRAG.MASCOTAS} vm
WHERE ($1 = '' OR vm.estado::text = $1)
  AND (
    $2 = '' OR
    vm.nombre       ILIKE '%' || $2 || '%' OR
    vm.raza_nombre  ILIKE '%' || $2 || '%' OR
    vm.dueno_nombre ILIKE '%' || $2 || '%'
  );`, [estado, buscar]);
    return Number.parseInt(filas[0].count, 10);
  },

  eliminarMascota: async (id) => { await conexionBaseDatos.query(`DELETE FROM mascotas WHERE id = $1;

-- ══════════════════════════
-- REPORTES
-- ══════════════════════════`, [id]); },

  // ── Reportes (usa vistaPerfiles para el autor) ──────────────────
  // ⚠️ DEPRECADO: estas funciones ya no se usan. El admin.controller.js ahora
  // usa services/reportes.service.js + repositories/reportes.repository.js,
  // que trabajan sobre la tabla real "reportes" en vez de reutilizar
  // publicaciones_busqueda como sustituto. Se dejan aquí temporalmente por
  // si algo más las referencia; bórralas cuando confirmes que no es así.
  obtenerTodosReportes: async (estado = '', buscar = '', limite = 20, desplazamiento = 0) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT
    pb.id,
    pb.publicacion_id,
    p.usuario_id,
    pb.descripcion  AS motivo,
    'pendiente'     AS estado,
    p.creado_en,
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS reportado_por
FROM publicaciones_busqueda pb
JOIN  publicaciones   p  ON p.id         = pb.publicacion_id
JOIN ${FRAG.PERFILES}  vp ON vp.usuario_id = p.usuario_id
WHERE ($1::text = '' OR pb.descripcion ILIKE '%' || $1::text || '%')
ORDER BY p.creado_en DESC
LIMIT $2 OFFSET $3;`, [buscar, limite, desplazamiento]);
    return filas;
  },

  contarTodosReportes: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT COUNT(*) FROM publicaciones_busqueda;`);
    return Number.parseInt(filas[0].count, 10);
  },

  actualizarEstadoReporte: async (id, estado) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT 1;`, [id, estado]);
    return filas[0];
  },

  eliminarPublicacionReportada: async (reporteId) => {
    await conexionBaseDatos.query(`DELETE FROM publicaciones
WHERE id = (SELECT publicacion_id FROM publicaciones_busqueda WHERE id = $1);

-- ══════════════════════════════════════════════════════════════════
-- LUGARES PENDIENTES DE VALIDACIÓN (mapa de adopción)
-- ══════════════════════════════════════════════════════════════════`, [reporteId]);
  },

  // ── Lugares pendientes de validación (mapa) ─────────────────────
  obtenerLugaresPendientes: async (limite = 20, desplazamiento = 0) => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT l.id, l.nombre, l.descripcion, l.tipo, l.latitud, l.longitud,
       l.direccion, l.telefono, l.email, l.sitio_web, l.usuario_id, l.creado_en,
       u.email AS email_dueno,
       COALESCE(ref.nombre_refugio, vet.nombre_veterinaria) AS nombre_dueno
FROM lugares l
JOIN usuarios u ON u.id = l.usuario_id
LEFT JOIN refugios     ref ON ref.usuario_id = u.id
LEFT JOIN veterinarias vet ON vet.usuario_id = u.id
WHERE l.verificado = FALSE
ORDER BY l.creado_en ASC
LIMIT $1 OFFSET $2;`, [limite, desplazamiento]);
    return filas;
  },

  contarLugaresPendientes: async () => {
    const { rows: filas } = await conexionBaseDatos.query(`SELECT COUNT(*) FROM lugares WHERE verificado = FALSE;`);
    return Number.parseInt(filas[0].count, 10);
  },

  verificarLugar: async (id) => {
    const { rows: filas } = await conexionBaseDatos.query(`UPDATE lugares
SET verificado = TRUE, verificado_en = NOW()
WHERE id = $1
RETURNING *;`, [id]);
    return filas[0] || null;
  },

  rechazarLugar: async (id) => {
    const { rows: filas } = await conexionBaseDatos.query(`DELETE FROM lugares WHERE id = $1 AND verificado = FALSE
RETURNING id;`, [id]);
    return filas[0] || null;
  },
};

module.exports = RepositorioAdministrador;
