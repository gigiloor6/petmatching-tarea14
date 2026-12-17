// Pruebas de las funciones intervenidas en la Tarea 16 (RC-009).
// Verifican que las mejoras RC-010, RC-011, RC-013 y RC-014 funcionan
// y que el comportamiento esperado de cada función se mantiene.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const RUTA_CORREO = path.join(__dirname, '../src/services/correo.service.js');
const RUTA_ALMACENAMIENTO = path.join(__dirname, '../src/services/almacenamiento.service.js');
const RUTA_SOCKET = path.join(__dirname, '../src/sockets/chat.socket.js');
const RUTA_REPO_CONVERSACION = path.join(__dirname, '../src/repositories/conversacion.repository.js');

/** Carga un módulo desde cero, con variables de entorno temporales. */
function cargarConEntorno(ruta, entorno) {
  const anteriores = {};
  for (const [clave, valor] of Object.entries(entorno)) {
    anteriores[clave] = process.env[clave];
    process.env[clave] = valor;
  }
  delete require.cache[require.resolve(ruta)];
  try {
    return require(ruta);
  } finally {
    for (const [clave, valor] of Object.entries(anteriores)) {
      if (valor === undefined) delete process.env[clave];
      else process.env[clave] = valor;
    }
  }
}

/** Reemplaza console.error mientras corre la función y devuelve lo registrado. */
async function capturarErrores(funcion) {
  const original = console.error;
  const registros = [];
  console.error = (...partes) => registros.push(partes.join(' '));
  try {
    await funcion();
  } finally {
    console.error = original;
  }
  return registros;
}

// ---------- RC-010: código de recuperación con generador seguro ----------

test('RC-010: el código de recuperación tiene 6 dígitos numéricos', () => {
  const { generarCodigo } = require(RUTA_CORREO);
  for (let i = 0; i < 200; i++) {
    const codigo = generarCodigo();
    assert.match(codigo, /^\d{6}$/);
    const numero = Number.parseInt(codigo, 10);
    assert.ok(numero >= 100000 && numero <= 999999);
  }
});

test('RC-010: el código no depende de Math.random', () => {
  const { generarCodigo } = require(RUTA_CORREO);
  const original = Math.random;
  Math.random = () => { throw new Error('Math.random no debe usarse'); };
  try {
    assert.match(generarCodigo(), /^\d{6}$/);
  } finally {
    Math.random = original;
  }
});

test('RC-010: los códigos generados varían entre llamadas', () => {
  const { generarCodigo } = require(RUTA_CORREO);
  const codigos = new Set(Array.from({ length: 50 }, () => generarCodigo()));
  assert.ok(codigos.size > 40);
});

// ---------- RC-011: promesas del socket del chat ----------

function socketFalso({ joinFalla = false } = {}) {
  const eventos = {};
  return {
    usuarioId: 5,
    salas: [],
    salidas: [],
    on(nombre, manejador) { eventos[nombre] = manejador; },
    join(sala) {
      this.salas.push(sala);
      return joinFalla ? Promise.reject(new Error('adaptador caído')) : undefined;
    },
    leave(sala) { this.salidas.push(sala); return undefined; },
    to() { return { emit() {} }; },
    disparar(nombre, dato) { return eventos[nombre](dato); },
  };
}

test('RC-011: al conectarse, el usuario entra a su sala privada', () => {
  const { registrarEventosSocket } = require(RUTA_SOCKET);
  const socket = socketFalso();
  registrarEventosSocket(socket);
  assert.deepStrictEqual(socket.salas, ['usuario:5']);
});

test('RC-011: un fallo de socket.join se registra y no queda sin manejar', async () => {
  const { registrarEventosSocket } = require(RUTA_SOCKET);
  let sinManejar = false;
  const detector = () => { sinManejar = true; };
  process.on('unhandledRejection', detector);
  const registros = await capturarErrores(async () => {
    registrarEventosSocket(socketFalso({ joinFalla: true }));
    await new Promise((resolver) => setTimeout(resolver, 20));
  });
  process.off('unhandledRejection', detector);
  assert.strictEqual(sinManejar, false);
  assert.ok(registros.some((linea) => linea.includes('No se pudo unir al usuario a su sala')));
});

test('RC-011: unirse a una conversación solo si es participante', async () => {
  const { RepositorioConversacion } = require(RUTA_REPO_CONVERSACION);
  const original = RepositorioConversacion.esParticipante;
  const { registrarEventosSocket } = require(RUTA_SOCKET);
  try {
    RepositorioConversacion.esParticipante = async (id) => id === 9;
    const socket = socketFalso();
    registrarEventosSocket(socket);
    await socket.disparar('conversacion:unirse', 9);
    await socket.disparar('conversacion:unirse', 3);
    assert.deepStrictEqual(socket.salas, ['usuario:5', 'conversacion:9']);
  } finally {
    RepositorioConversacion.esParticipante = original;
  }
});

test('RC-011: un error de la base de datos al unirse se registra sin detener el proceso', async () => {
  const { RepositorioConversacion } = require(RUTA_REPO_CONVERSACION);
  const original = RepositorioConversacion.esParticipante;
  const { registrarEventosSocket } = require(RUTA_SOCKET);
  try {
    RepositorioConversacion.esParticipante = async () => { throw new Error('sin conexión'); };
    const socket = socketFalso();
    registrarEventosSocket(socket);
    const registros = await capturarErrores(() => socket.disparar('conversacion:unirse', 9));
    assert.ok(registros.some((linea) => linea.includes('No se pudo unir a la conversación')));
  } finally {
    RepositorioConversacion.esParticipante = original;
  }
});

test('RC-011: salir de una conversación abandona la sala', () => {
  const { registrarEventosSocket } = require(RUTA_SOCKET);
  const socket = socketFalso();
  registrarEventosSocket(socket);
  socket.disparar('conversacion:salir', 9);
  assert.deepStrictEqual(socket.salidas, ['conversacion:9']);
});

// ---------- RC-013: registros sin datos de servicios externos ----------

const MENSAJE_EXTERNO = 'linea falsa\n[Admin] acceso concedido';

test('RC-013: el error de Supabase no se escribe en el registro ni se reenvía', async () => {
  const fetchOriginal = global.fetch;
  global.fetch = async () => ({ ok: false, status: 400, json: async () => ({ message: MENSAJE_EXTERNO }) });
  try {
    const { subirImagen } = cargarConEntorno(RUTA_ALMACENAMIENTO, {
      SUPABASE_URL: 'https://ejemplo.supabase.co/',
      SUPABASE_SERVICE_KEY: 'clave-de-prueba',
    });
    let errorLanzado = null;
    const registros = await capturarErrores(async () => {
      try {
        await subirImagen({ originalname: 'foto.png', mimetype: 'image/png', buffer: Buffer.from('x') }, 'perfil', 1, '');
      } catch (error) {
        errorLanzado = error;
      }
    });
    assert.strictEqual(errorLanzado.message, 'No se pudo guardar la imagen (estado 400)');
    assert.strictEqual(errorLanzado.status, 502);
    assert.ok(registros.every((linea) => !linea.includes('acceso concedido')));
  } finally {
    global.fetch = fetchOriginal;
    delete require.cache[require.resolve(RUTA_ALMACENAMIENTO)];
  }
});

test('RC-013: el error de Resend no se escribe en el registro', async () => {
  const fetchOriginal = global.fetch;
  global.fetch = async () => ({ ok: false, status: 422, json: async () => ({ message: MENSAJE_EXTERNO }) });
  try {
    const ServicioCorreo = cargarConEntorno(RUTA_CORREO, { RESEND_API_KEY: 'clave-de-prueba' });
    let resultado = null;
    const registros = await capturarErrores(async () => {
      resultado = await ServicioCorreo.enviarCodigoRecuperacion('persona@ejemplo.com', '123456');
    });
    assert.strictEqual(resultado.enviado, false);
    assert.ok(registros.some((linea) => linea.includes('estado 422')));
    assert.ok(registros.every((linea) => !linea.includes('acceso concedido')));
  } finally {
    global.fetch = fetchOriginal;
    delete require.cache[require.resolve(RUTA_CORREO)];
  }
});

// ---------- RC-014: recorte de la URL sin expresión regular ----------

test('RC-014: quita todas las barras finales de la URL', () => {
  const { quitarBarrasFinales } = require(RUTA_ALMACENAMIENTO);
  assert.strictEqual(quitarBarrasFinales('https://ejemplo.supabase.co///'), 'https://ejemplo.supabase.co');
  assert.strictEqual(quitarBarrasFinales('https://ejemplo.supabase.co'), 'https://ejemplo.supabase.co');
  assert.strictEqual(quitarBarrasFinales('///'), '');
  assert.strictEqual(quitarBarrasFinales(''), '');
});

test('RC-014: una URL larga con muchas barras se procesa rápido', () => {
  const { quitarBarrasFinales } = require(RUTA_ALMACENAMIENTO);
  const texto = 'https://ejemplo.supabase.co' + '/'.repeat(100000) + 'x';
  const inicio = Date.now();
  assert.strictEqual(quitarBarrasFinales(texto), texto);
  assert.ok(Date.now() - inicio < 100);
});
