const { body } = require('express-validator');

const validarInicioSesion = [
  body('email').isEmail().withMessage('Email inválido'),
  body('password').notEmpty().withMessage('La contraseña es requerida'),
];

const validarRegistro = [
  body('nombre').trim().notEmpty().withMessage('El nombre es requerido'),
  body('email').isEmail().withMessage('Email inválido'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('La contraseña debe tener al menos 8 caracteres'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) throw new Error('Las contraseñas no coinciden');
    return true;
  }),
  body('tipoUsuario')
    .isIn(['persona', 'refugio', 'veterinaria'])
    .withMessage('Tipo de usuario inválido'),
  // Refugios y veterinarias deben marcar su ubicación en el mapa al registrarse;
  // esa ubicación es la que luego un admin valida para mostrarla en /mapa.
  body('latitud').custom((value, { req }) => {
    if (['refugio', 'veterinaria'].includes(req.body.tipoUsuario)) {
      if (value === undefined || value === null || value === '' || Number.isNaN(Number.parseFloat(value))) {
        throw new Error('Debes marcar la ubicación en el mapa');
      }
    }
    return true;
  }),
  body('longitud').custom((value, { req }) => {
    if (['refugio', 'veterinaria'].includes(req.body.tipoUsuario)) {
      if (value === undefined || value === null || value === '' || Number.isNaN(Number.parseFloat(value))) {
        throw new Error('Debes marcar la ubicación en el mapa');
      }
    }
    return true;
  }),
];

// El link de verificación llega por query string (GET, clic directo desde el
// correo), así que no validamos con express-validator (que trabaja sobre
// req.body); el servicio ya valida que el token exista, coincida y no haya vencido.
const validarReenviarLinkVerificacion = [
  body('email').isEmail().withMessage('Email inválido'),
];

const validarSolicitarRecuperacion = [
  body('email').isEmail().withMessage('Email inválido'),
];

const validarRestablecerContrasena = [
  body('email').isEmail().withMessage('Email inválido'),
  body('codigo').trim().notEmpty().withMessage('El código es requerido'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('La contraseña debe tener al menos 8 caracteres'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) throw new Error('Las contraseñas no coinciden');
    return true;
  }),
];

module.exports = {
  validarInicioSesion,
  validarRegistro,
  validarReenviarLinkVerificacion,
  validarSolicitarRecuperacion,
  validarRestablecerContrasena,
};
