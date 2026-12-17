
const RepositorioAdministrador = require('../repositories/admin.repository');
const RepositorioAutenticacion = require('../repositories/autenticacion.repository');

const bcrypt    = require('bcryptjs');

const ServicioAdministrador = {

  // ── Perfil del administrador autenticado ───────────────────────
  obtenerMiPerfilAdministrador: async (usuarioId) => {
    const fila = await RepositorioAdministrador.obtenerPerfilAdministrador(usuarioId);
    if (!fila) throw { status: 404, message: 'Perfil de administrador no encontrado' };
    return {
      id:           fila.id,
      usuarioId:    fila.usuario_id,
      nombres:      fila.nombres,
      apellidos:    fila.apellidos,
      email:        fila.email,
      telefono:     fila.telefono,
      ciudad:       fila.ciudad,
      fotoPerfil:   fila.foto_perfil,
      bio:          fila.bio,
      actualizadoEn: fila.actualizado_en,
    };
  },

  actualizarMiPerfilAdministrador: async (usuarioId, datos) => {
    const fila = await RepositorioAdministrador.actualizarPerfilAdministrador(usuarioId, datos);
    if (!fila) throw { status: 404, message: 'Administrador no encontrado' };
    return {
      id:           fila.id,
      usuarioId:    fila.usuario_id,
      nombres:      fila.nombres,
      apellidos:    fila.apellidos,
      telefono:     fila.telefono,
      ciudad:       fila.ciudad,
      fotoPerfil:   fila.foto_perfil,
      bio:          fila.bio,
      actualizadoEn: fila.actualizado_en,
    };
  },

  // ── Crear otro administrador ────────────────────────────────────
  crearAdministrador: async ({ email, password, contrasena: contrasenaAlt, nombres, apellidos, telefono, ciudad, bio }) => {
    const contrasena = password ?? contrasenaAlt;
    if (!email || !contrasena || !nombres) {
      throw { status: 400, message: 'Email, contraseña y nombres son obligatorios' };
    }
    if (contrasena.length < 8) {
      throw { status: 400, message: 'La contraseña debe tener al menos 8 caracteres' };
    }
    if (telefono && !/^[0-9]+$/.test(telefono)) {
      throw { status: 400, message: 'El teléfono solo puede contener números' };
    }

    const existente = await RepositorioAutenticacion.buscarPorCorreo(email);
    if (existente) throw { status: 409, message: 'Ese email ya está registrado' };

    const hash = await bcrypt.hash(contrasena, 10);

    // Antes: crearUsuario() y crearAdministrador() eran 2 inserts sueltos —
    // si el segundo fallaba, quedaba una cuenta huérfana sin perfil de admin.
    // Ahora usa la misma transacción atómica que el registro público.
    const nuevoUsuario = await RepositorioAutenticacion.registrarUsuarioConSubtabla({
      email,
      contrasenaHash: hash,
      tipoUsuario: 'admin',
      datosSubtabla: {
        nombres,
        apellidos: apellidos || null,
        telefono:  telefono  || null,
        ciudad:    ciudad    || null,
        bio:       bio       || null,
      },
    });

    return {
      id:          nuevoUsuario.id,
      email:       nuevoUsuario.email,
      tipoUsuario: nuevoUsuario.tipo_usuario,
      creadoEn:    nuevoUsuario.creado_en,
      nombres,
      apellidos:   apellidos || null,
      telefono:    telefono  || null,
      ciudad:      ciudad    || null,
      bio:         perfilAdministrador.bio,
    };
  },

  // ── Panel de estadísticas ───────────────────────────────────────
  obtenerEstadisticas: async () => {
    const datos = await RepositorioAdministrador.obtenerEstadisticasPanel();
    return {
      totalUsuarios:      Number.parseInt(datos.total_usuarios),
      totalPersonas:      Number.parseInt(datos.total_personas),
      totalRefugios:      Number.parseInt(datos.total_refugios),
      totalVeterinarias:  Number.parseInt(datos.total_veterinarias),
      totalPublicaciones: Number.parseInt(datos.total_publicaciones),
      totalMascotas:      Number.parseInt(datos.total_mascotas),
      totalAdoptadas:     Number.parseInt(datos.total_adoptadas),
      reportesPendientes: Number.parseInt(datos.reportes_pendientes),
    };
  },

  obtenerUsuariosPorTipo: async () => {
    const filas = await RepositorioAdministrador.obtenerUsuariosPorTipo();
    return filas.map(f => ({ tipo: f.tipo, total: Number.parseInt(f.total) }));
  },

  obtenerPublicacionesPorMes: async () => {
    const filas = await RepositorioAdministrador.obtenerPublicacionesPorMes();
    return filas.map(f => ({ mes: f.mes, total: Number.parseInt(f.total) }));
  },

  obtenerMascotasPorEstado: async () => {
    const filas = await RepositorioAdministrador.obtenerMascotasPorEstado();
    return filas.map(f => ({ estado: f.estado, total: Number.parseInt(f.total) }));
  },

  obtenerMejoresRefugios: async () => {
    const filas = await RepositorioAdministrador.obtenerMejoresRefugios();
    return filas.map(f => ({ nombre: f.nombre, total: Number.parseInt(f.total) }));
  },

  obtenerCrecimientoUsuarios: async () => {
    const filas = await RepositorioAdministrador.obtenerCrecimientoUsuarios();
    return filas.map(f => ({ fecha: f.fecha, total: Number.parseInt(f.total) }));
  },

  // ── Usuarios ───────────────────────────────────────────────────
  obtenerUsuarios: async ({ pagina = 1, limite = 20, buscar = '' }) => {
    const desplazamiento = (pagina - 1) * limite;
    const [datos, total] = await Promise.all([
      RepositorioAdministrador.obtenerTodosUsuarios(buscar, limite, desplazamiento),
      RepositorioAdministrador.contarTodosUsuarios(buscar),
    ]);
    return {
      datos: datos.map(u => ({
        id:          u.id,
        email:       u.email,
        nombre:      u.nombre,
        tipoUsuario: u.tipo_usuario,
        ciudad:      u.ciudad,
        fotoPerfil:  u.foto_perfil,
        creadoEn:    u.creado_en,
        estado:      u.estado,
      })),
      total, pagina, limite,
    };
  },

  obtenerUsuarioPorId: async (id) => {
    const usuario = await RepositorioAdministrador.obtenerUsuarioPorId(id);
    if (!usuario) throw { status: 404, message: 'Usuario no encontrado' };
    return {
      id: usuario.id, email: usuario.email, nombre: usuario.nombre,
      tipoUsuario: usuario.tipo_usuario,
      ciudad: usuario.ciudad, fotoPerfil: usuario.foto_perfil,
      creadoEn: usuario.creado_en, estado: usuario.estado,
    };
  },

  bloquearUsuario:    async (id) => RepositorioAdministrador.bloquearUsuario(id),
  desbloquearUsuario: async (id) => RepositorioAdministrador.desbloquearUsuario(id),
  eliminarUsuario:    async (id) => RepositorioAdministrador.eliminarUsuario(id),

  // ── Publicaciones ──────────────────────────────────────────────
  obtenerPublicaciones: async ({ pagina = 1, limite = 20, buscar = '' }) => {
    const desplazamiento = (pagina - 1) * limite;
    const [datos, total] = await Promise.all([
      RepositorioAdministrador.obtenerTodasPublicaciones(buscar, limite, desplazamiento),
      RepositorioAdministrador.contarTodasPublicaciones(buscar),
    ]);
    return {
      datos: datos.map(p => ({
        id:               p.id,
        usuarioId:        p.usuario_id,
        autor:            p.autor,
        tipoPublicacion:  p.tipo_publicacion,
        contenido:        p.contenido,
        imagen:           p.imagen,
        likesCount:  Number.parseInt(p.likes_count)       || 0,
        comentariosCount: Number.parseInt(p.comentarios_count) || 0,
        creadoEn:         p.creado_en,
      })),
      total, pagina, limite,
    };
  },

  eliminarPublicacion: async (id) => RepositorioAdministrador.eliminarPublicacion(id),

  // ── Mascotas ───────────────────────────────────────────────────
  obtenerMascotas: async ({ pagina = 1, limite = 20, estado = '', buscar = '' }) => {
    const desplazamiento = (pagina - 1) * limite;
    const [datos, total] = await Promise.all([
      RepositorioAdministrador.obtenerTodasMascotas(estado, buscar, limite, desplazamiento),
      RepositorioAdministrador.contarTodasMascotas(estado, buscar),
    ]);
    return {
      datos: datos.map(p => ({
        id:           p.id,
        nombre:       p.nombre,
        tipoMascota:  p.tipo_mascota,
        sexo:         p.sexo,
        edad:         p.edad,
        estado:       p.estado,
        refugioNombre: p.refugio_nombre,
        creadoEn:     p.creado_en,
      })),
      total, pagina, limite,
    };
  },

  eliminarMascota: async (id) => RepositorioAdministrador.eliminarMascota(id),

  // ── Reportes ───────────────────────────────────────────────────
  obtenerReportes: async ({ pagina = 1, limite = 20, estado = '', buscar = '' }) => {
    const desplazamiento = (pagina - 1) * limite;
    const [datos, total] = await Promise.all([
      RepositorioAdministrador.obtenerTodosReportes(estado, buscar, limite, desplazamiento),
      RepositorioAdministrador.contarTodosReportes(),
    ]);
    return {
      datos: datos.map(r => ({
        id:            r.id,
        publicacionId: r.publicacion_id,
        usuarioId:     r.usuario_id,
        reportadoPor:  r.reportado_por,
        motivo:        r.motivo,
        estado:        r.estado,
        creadoEn:      r.creado_en,
      })),
      total, pagina, limite,
    };
  },

  actualizarEstadoReporte: async (id, estado) => RepositorioAdministrador.actualizarEstadoReporte(id, estado),
  eliminarPublicacionReportada: async (reporteId) => RepositorioAdministrador.eliminarPublicacionReportada(reporteId),

  // ── Lugares pendientes de validación ───────────────────────────
  obtenerLugaresPendientes: async ({ pagina = 1, limite = 20 }) => {
    const desplazamiento = (pagina - 1) * limite;
    const [datos, total] = await Promise.all([
      RepositorioAdministrador.obtenerLugaresPendientes(limite, desplazamiento),
      RepositorioAdministrador.contarLugaresPendientes(),
    ]);
    return { datos, total, pagina, limite };
  },

  verificarLugar: async (id) => {
    const lugar = await RepositorioAdministrador.verificarLugar(id);
    if (!lugar) throw { status: 404, message: 'Lugar no encontrado' };
    return lugar;
  },

  rechazarLugar: async (id) => {
    const lugar = await RepositorioAdministrador.rechazarLugar(id);
    if (!lugar) throw { status: 404, message: 'Lugar no encontrado o ya fue verificado' };
    return lugar;
  },
};

module.exports = ServicioAdministrador;


