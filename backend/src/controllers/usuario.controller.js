
const ServicioUsuario = require('../services/usuario.service');
const Almacenamiento = require('../services/almacenamiento.service');

const ControladorUsuario = {

  // Obtiene el perfil del usuario que actualmente ha iniciado sesión.
  // El identificador del usuario se obtiene de la información almacenada
  async obtenerMiPerfil(req, res) {
    try {
      const perfil = await ServicioUsuario.obtenerPerfil(req.user.id);
      return res.json(convertirACamelCase(perfil));
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message
      });
    }
  },

  // Obtiene el perfil de un usuario específico mediante el identificador
  // recibido como parámetro en la URL.
  async obtenerPerfil(req, res) {
    try {
      const perfil = await ServicioUsuario.obtenerPerfil(
        Number.parseInt(req.params.id)
      );

      return res.json(convertirACamelCase(perfil));
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message
      });
    }
  },

  // Actualiza la información del perfil del usuario autenticado.
  // Los nuevos datos del perfil se reciben desde el cuerpo de la petición.
  async actualizarPerfil(req, res) {
    try {
      const perfilActualizado = await ServicioUsuario.actualizarPerfil(
        req.user.id,
        req.body
      );

      return res.json(convertirACamelCase(perfilActualizado));
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message
      });
    }
  },

  // Actualiza únicamente la fotografía de perfil del usuario autenticado.
  // El archivo de imagen es procesado previamente por Multer y almacenado
  // en req.file. Posteriormente, se genera la dirección pública de la imagen.
  async actualizarFotoPerfil(req, res) {
    try {
      // Verifica que se haya recibido correctamente un archivo de imagen.
      if (!req.file) {
        return res.status(400).json({
          mensaje: 'No se recibió ninguna imagen'
        });
      }

      // Construye la dirección base del servidor utilizando el protocolo
      // y el nombre del host desde el cual se realizó la petición.
      const urlBase = `${req.protocol}://${req.get('host')}`;

      // Genera la dirección pública completa de la imagen almacenada
      // para que pueda ser utilizada directamente desde el frontend.
      const urlFoto = await Almacenamiento.subirImagen(req.file, 'perfil', req.user.id, urlBase);

      // Guarda la nueva dirección de la fotografía en el perfil del usuario.
      const perfilActualizado =
        await ServicioUsuario.actualizarFotoPerfil(
          req.user.id,
          urlFoto
        );

      return res.json(convertirACamelCase(perfilActualizado));
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message
      });
    }
  },

  // Busca usuarios utilizando diferentes criterios opcionales.
  // Permite filtrar por texto, tipo de usuario y aplicar paginación
  // mediante los parámetros recibidos en la URL.
  async buscar(req, res) {
    try {
      const q = req.query.q || '';
      const tipoUsuario = req.query.tipoUsuario || null;
      const pagina = Number.parseInt(req.query.page) || 1;
      const limite = Number.parseInt(req.query.limit) || 12;

      const resultado = await ServicioUsuario.buscar({
        q,
        usuarioId: req.user.id,
        tipoUsuario,
        pagina,
        limite
      });

      return res.json(resultado);
    } catch (error) {
      console.error(error);
      return res.status(error.status || 500).json({
        mensaje: error.message
      });
    }
  },
};

/*
 * Convierte y normaliza los datos del perfil al formato camelCase utilizado
 * por el frontend. Algunos campos pueden provenir de la base de datos en
 * formato snake_case, por lo que se comprueban ambas variantes para mantener
 * una estructura uniforme en la respuesta enviada al cliente.
 */
function convertirACamelCase(perfil) {
  if (!perfil) return null;

  return {
    id: perfil.id,
    email: perfil.email,

    tipoUsuario:
      perfil.tipoUsuario ??
      perfil.tipo_usuario ??
      null,

    creadoEn:
      perfil.creadoEn ??
      perfil.creado_en ??
      null,

    nombre: perfil.nombre ?? null,
    apellidos: perfil.apellidos ?? null,
    telefono: perfil.telefono ?? null,
    ciudad: perfil.ciudad ?? null,

    fotoPerfil:
      perfil.fotoPerfil ??
      perfil.foto_perfil ??
      null,

    bio: perfil.bio ?? null,

    // Convierte los valores de los conteos a tipo numérico y establece
    // cero como valor predeterminado cuando no existe información.
    cantidadMascotas: Number(
      perfil.cantidadMascotas ??
      perfil.mascotasCount ??
      perfil.mascotas_count ??
      0
    ),

    cantidadPublicaciones: Number(
      perfil.cantidadPublicaciones ??
      perfil.publicacionesCount ??
      perfil.publicaciones_count ??
      0
    ),

    seguidoresCount: Number(
      perfil.cantidadSeguidores ??
      perfil.seguidoresCount ??
      perfil.seguidores_count ??
      0
    ),

    siguiendoCount: Number(
      perfil.cantidadSiguiendo ??
      perfil.siguiendoCount ??
      perfil.siguiendo_count ??
      0
    ),

    // Información adicional que depende del tipo de usuario registrado.
    fechaNacimiento:
      perfil.fechaNacimiento ??
      perfil.fecha_nacimiento ??
      null,

    nombreRefugio:
      perfil.nombreRefugio ??
      perfil.nombre_refugio ??
      null,

    refugioRuc:
      perfil.refugioRuc ??
      perfil.refugio_ruc ??
      null,

    direccionFisica:
      perfil.direccionFisica ??
      perfil.direccion_fisica ??
      null,

    nombreVeterinaria:
      perfil.nombreVeterinaria ??
      perfil.nombre_veterinaria ??
      null,

    veterinariaRuc:
      perfil.veterinariaRuc ??
      perfil.vetRuc ??
      perfil.vet_ruc ??
      null,

    direccionVeterinaria:
      perfil.direccionVeterinaria ??
      perfil.vetDireccion ??
      perfil.vet_direccion ??
      null,

    especialidades: perfil.especialidades ?? null,
    servicios: perfil.servicios ?? null,
  };
}

// Elimina la cuenta del usuario que tiene la sesión iniciada: se borra de
// verdad de la base de datos (todo lo asociado se va en cascada), y su
// correo queda bloqueado para futuros logins/registros.
ControladorUsuario.eliminarCuenta = async (req, res) => {
  try {
    await ServicioUsuario.eliminarCuenta(req.user.id);
    return res.json({ mensaje: 'Cuenta eliminada' });
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ mensaje: error.message });
  }
};

module.exports = ControladorUsuario;

