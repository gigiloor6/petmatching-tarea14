const pool = require('../data/db');
const FRAG = require('./_sql-fragments');

const RepositorioUsuario = {

  buscarPorEmail: async (email) => {
    const { rows } = await pool.query(`SELECT
    id,
    email,
    contrasena,
    tipo_usuario AS "tipoUsuario",
    estado,
    creado_en AS "creadoEn"
FROM usuarios
WHERE email = $1;`, [email]);
    return rows[0] || null;
  },

  buscarPorId: async (id) => {
    const { rows } = await pool.query(`SELECT
    id,
    email,
    tipo_usuario AS "tipoUsuario",
    estado,
    creado_en AS "creadoEn"
FROM usuarios
WHERE id = $1;`, [id]);
    return rows[0] || null;
  },

  // Obtiene el perfil completo del usuario a partir de vistaPerfiles,
  // en vez de repetir a mano el COALESCE contra las 4 subtablas.
  obtenerPerfil: async (id) => {
    const { rows } = await pool.query(`SELECT
    vp.usuario_id AS id,
    vp.email,
    vp.tipo_usuario AS "tipoUsuario",
    u.estado,
    vp.creado_en AS "creadoEn",

    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre,

    vp.apellidos,
    vp.telefono,
    vp.ciudad,
    vp.foto_perfil AS "fotoPerfil",
    vp.bio,

    vp.fecha_nacimiento AS "fechaNacimiento",
    vp.nombre_refugio AS "nombreRefugio",
    vp.refugio_ruc AS "refugioRuc",
    vp.direccion_fisica AS "direccionFisica",
    vp.refugio_descripcion AS "refugioDescripcion",

    vp.nombre_veterinaria AS "nombreVeterinaria",
    vp.vet_ruc AS "vetRuc",
    vp.vet_direccion AS "vetDireccion",
    vp.especialidades,
    vp.servicios,

    (SELECT COUNT(*) FROM mascotas WHERE usuario_id = vp.usuario_id) AS "mascotasCount",
    (SELECT COUNT(*) FROM publicaciones WHERE usuario_id = vp.usuario_id) AS "publicacionesCount",
    (SELECT COUNT(*) FROM seguidores WHERE seguido_id = vp.usuario_id) AS "seguidoresCount",
    (SELECT COUNT(*) FROM seguidores WHERE seguidor_id = vp.usuario_id) AS "siguiendoCount"

FROM ${FRAG.PERFILES} vp
JOIN usuarios u ON u.id = vp.usuario_id
WHERE vp.usuario_id = $1;`, [id]);
    return rows[0] || null;
  },

  // Actualiza la foto en la tabla correspondiente al tipo de usuario
  actualizarFotoPerfil: async (id, tipoUsuario, fotoUrl) => {
    const tablas = {
      persona:     { tabla: 'personas',     columna: 'usuario_id' },
      refugio:     { tabla: 'refugios',     columna: 'usuario_id' },
      veterinaria: { tabla: 'veterinarias', columna: 'usuario_id' },
      admin:       { tabla: 'admins',       columna: 'usuario_id' },
    };
    const configuracion = tablas[tipoUsuario];
    if (!configuracion) throw { status: 400, message: 'Tipo de usuario no soportado' };

    await pool.query(
      `UPDATE ${configuracion.tabla} SET foto_perfil = $1, actualizado_en = NOW() WHERE ${configuracion.columna} = $2`,
      [fotoUrl, id]
    );
  },

  // Antes llamaba al procedimiento almacenado spActualizarPerfil (el CASE
  // por tipo_usuario para saber qué subtabla tocar). Ahora es un UPDATE
  // directo por tipo, con la misma semántica: COALESCE(NULLIF(valor, ''), columna)
  // — si no mandan el campo (o viene vacío), se conserva el valor anterior.
  actualizarPerfilConProcedimiento: async (usuario_id, tipoUsuario, datos) => {
    let payload;
    switch (tipoUsuario) {
      case 'persona':
        payload = {
          nombres:     datos.nombres   || datos.nombre || null,
          // El formulario de "Editar perfil" sólo tiene UN campo ("nombre
          // completo"), nunca manda "apellidos" por separado. Si lo dejamos
          // en null, el COALESCE conserva el apellido viejo para siempre y
          // se va pegando al nombre nuevo en cada edición. Por eso, si no
          // viene explícito, lo limpiamos.
          apellidos:   'apellidos' in datos ? (datos.apellidos || '') : '',
          telefono:    datos.telefono  || null,
          ciudad:      datos.ciudad    || null,
          bio:         datos.bio       || null,
          foto_perfil: datos.foto_perfil || null,
        };
        break;
      case 'refugio':
        payload = {
          nombre_refugio:   datos.nombre_refugio   || datos.nombre || null,
          ruc:              datos.ruc              || null,
          telefono:         datos.telefono         || null,
          direccion_fisica: datos.direccion_fisica || null,
          descripcion:      datos.descripcion      || null,
          foto_perfil:      datos.foto_perfil      || null,
        };
        break;
      case 'veterinaria':
        payload = {
          nombre_veterinaria: datos.nombre_veterinaria || datos.nombre || null,
          ruc:                datos.ruc                || null,
          telefono:           datos.telefono           || null,
          direccion:          datos.direccion          || null,
          servicios:          datos.servicios          || null,
          foto_perfil:        datos.foto_perfil        || null,
        };
        break;
      case 'admin':
        payload = {
          nombres:     datos.nombres   || datos.nombre || null,
          apellidos:   'apellidos' in datos ? (datos.apellidos || '') : '',
          telefono:    datos.telefono  || null,
          ciudad:      datos.ciudad    || null,
          bio:         datos.bio       || null,
          foto_perfil: datos.foto_perfil || null,
        };
        break;
      default:
        throw { status: 400, message: 'Tipo de usuario no soportado' };
    }

    const tablasPorTipo = {
      persona:     'personas',
      refugio:     'refugios',
      veterinaria: 'veterinarias',
      admin:       'admins',
    };
    const tabla = tablasPorTipo[tipoUsuario];

    // Arma "columna = COALESCE(NULLIF($n, ''), columna)" para cada campo,
    // en el mismo orden que payload, y pasa usuario_id como último parámetro.
    const columnas = Object.keys(payload);
    const asignaciones = columnas
      .map((col, i) => `${col} = COALESCE(NULLIF($${i + 1}, ''), ${col})`)
      .join(',\n        ');
    const valores = columnas.map((col) => payload[col]);
    const posicionUsuarioId = columnas.length + 1;

    await pool.query(
      `UPDATE ${tabla} SET
        ${asignaciones},
        actualizado_en = NOW()
      WHERE usuario_id = $${posicionUsuarioId};`,
      [...valores, usuario_id]
    );

    if ((tipoUsuario === 'persona' || tipoUsuario === 'admin') && !('apellidos' in datos)) {
      const tablaApellidos = tipoUsuario === 'persona' ? 'personas' : 'admins';
      await pool.query(
        `UPDATE ${tablaApellidos} SET apellidos = '' WHERE usuario_id = $1;`,
        [usuario_id]
      );
    }

    // El procedimiento viejo (a propósito o por descuido de quien lo
    // escribió) no tocaba fecha_nacimiento en el caso 'persona'. La
    // actualizamos aparte para no perder esa funcionalidad.
    if (tipoUsuario === 'persona' && datos.fecha_nacimiento) {
      await pool.query(
        `UPDATE personas SET fecha_nacimiento = $2, actualizado_en = NOW() WHERE usuario_id = $1;`,
        [usuario_id, datos.fecha_nacimiento]
      );
    }

    return rows[0]; // { p_ok: true }
  },

  // Busca perfiles de personas, refugios y veterinarias (usa vistaPerfiles
  // en vez de repetir el mismo COALESCE contra las 3 subtablas)
  buscar: async ({ q = '', usuarioId, tipoUsuario = null, limite = 12, desplazamiento = 0 }) => {
    const { rows } = await pool.query(`-- Excluye al usuario actual, administradores y cuentas bloqueadas
SELECT
    vp.usuario_id AS id,
    vp.email,
    vp.tipo_usuario AS "tipoUsuario",
    vp.nombre_principal || COALESCE(' ' || NULLIF(vp.apellidos, ''), '') AS nombre,
    vp.foto_perfil AS "fotoPerfil",
    vp.ciudad,
    (SELECT COUNT(*) FROM mascotas WHERE usuario_id = vp.usuario_id) AS "mascotasCount"
FROM ${FRAG.PERFILES} vp
JOIN usuarios u ON u.id = vp.usuario_id
WHERE vp.tipo_usuario <> 'admin'
  AND u.estado = 'activo'
  AND vp.usuario_id <> $2
  AND (
    $1 = '' OR
    (vp.nombre_principal || ' ' || COALESCE(vp.apellidos, '')) ILIKE '%' || $1 || '%' OR
    vp.ciudad ILIKE '%' || $1 || '%'
  )
  AND ($4::tipo_usuario IS NULL OR vp.tipo_usuario = $4::tipo_usuario)
ORDER BY nombre ASC NULLS LAST
LIMIT $3 OFFSET $5;`, [
      q, usuarioId, limite, tipoUsuario, desplazamiento
    ]);
    return rows;
  },

  contarBusqueda: async ({ q = '', usuarioId, tipoUsuario = null }) => {
    const { rows } = await pool.query(`SELECT COUNT(*)
FROM ${FRAG.PERFILES} vp
JOIN usuarios u ON u.id = vp.usuario_id
WHERE vp.tipo_usuario <> 'admin'
  AND u.estado = 'activo'
  AND vp.usuario_id <> $2
  AND (
    $1 = '' OR
    (vp.nombre_principal || ' ' || COALESCE(vp.apellidos, '')) ILIKE '%' || $1 || '%' OR
    vp.ciudad ILIKE '%' || $1 || '%'
  )
  AND ($3::tipo_usuario IS NULL OR vp.tipo_usuario = $3::tipo_usuario);`, [q, usuarioId, tipoUsuario]);
    return Number.parseInt(rows[0].count, 10);
  },

  // ── Eliminación real de cuenta ──────────────────────────────────────
  // Borra al usuario de verdad (todo lo asociado se va en cascada por las
  // FKs: mascotas, publicaciones, comentarios, likes, mensajes, etc.), y
  // deja registrado el correo en la lista negra para que no pueda volver
  // a entrar ni registrarse de nuevo con el mismo correo.
  eliminarCuenta: async (id) => {
    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const { rows } = await cliente.query(`SELECT email FROM usuarios WHERE id = $1;`, [id]);
      const usuario = rows[0];
      if (!usuario) {
        await cliente.query('ROLLBACK');
        return null;
      }

      // Reportes "contra" este usuario no tienen FK (contenido_id es
      // polimórfico), los limpiamos a mano para no dejar basura huérfana.
      await cliente.query(
        `DELETE FROM reportes WHERE tipo_contenido = 'usuario' AND contenido_id = $1;`,
        [id]
      );

      await cliente.query(
        `INSERT INTO correos_eliminados (email) VALUES ($1)
         ON CONFLICT (email) DO NOTHING;`,
        [usuario.email]
      );

      // El resto (personas/refugios/veterinarias, mascotas, publicaciones,
      // comentarios, likes, seguidores, bloqueos, conversaciones, mensajes,
      // notificaciones, matches...) se borra solo por ON DELETE CASCADE.
      await cliente.query(`DELETE FROM usuarios WHERE id = $1;`, [id]);

      await cliente.query('COMMIT');
      return usuario.email;
    } catch (err) {
      await cliente.query('ROLLBACK');
      throw err;
    } finally {
      cliente.release();
    }
  },

  // true si ese correo pertenece a una cuenta que fue eliminada antes.
  correoFueEliminado: async (email) => {
    const { rows } = await pool.query(
      `SELECT 1 FROM correos_eliminados WHERE email = $1;`,
      [email]
    );
    return rows.length > 0;
  },
};

module.exports = RepositorioUsuario;
