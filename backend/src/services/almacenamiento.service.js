require('dotenv').config();
const fs   = require('fs');
const path = require('path');

// Guarda las imágenes subidas por los usuarios.
//  - Producción: Supabase Storage (bucket público). Los archivos no se pierden
//    cuando Render reinicia el servidor.
//  - Local: si SUPABASE_URL / SUPABASE_SERVICE_KEY no están definidas, guarda en
//    la carpeta /uploads como antes, para que puedas seguir desarrollando.
// Usa el fetch nativo de Node 18+, no necesita paquetes extra.

/**
 * Quita las barras finales de una URL sin usar expresiones regulares, para
 * evitar el retroceso superlineal (RC-014, regla S8786 de SonarQube).
 */
function quitarBarrasFinales(texto) {
  let fin = texto.length;
  while (fin > 0 && texto[fin - 1] === '/') fin--;
  return texto.slice(0, fin);
}

const SUPABASE_URL   = quitarBarrasFinales(process.env.SUPABASE_URL || '');
const SUPABASE_KEY   = process.env.SUPABASE_SERVICE_KEY || '';
const BUCKET         = process.env.SUPABASE_BUCKET || 'petmatch';
const supabaseListo  = !!(SUPABASE_URL && SUPABASE_KEY);
const carpetaLocal   = path.join(__dirname, '../../uploads');

if (!supabaseListo) {
  console.warn('[Almacenamiento] Supabase Storage no está configurado: las imágenes se guardarán en /uploads (solo para desarrollo local).');
}

function nombreArchivo(prefijo, usuarioId, archivo) {
  const extension = path
    .extname(archivo.originalname || '')
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .slice(0, 6);
  return `${prefijo}-${usuarioId}-${Date.now()}${extension}`;
}

/**
 * Sube una imagen recibida por Multer (memoryStorage) y devuelve su URL pública.
 * @param {object} archivo   req.file de Multer (buffer + mimetype)
 * @param {string} prefijo   'perfil' | 'mascota' | 'pub'
 * @param {number} usuarioId id del usuario que sube la imagen
 * @param {string} urlBase   solo se usa en modo local: http://host:puerto
 */
async function subirImagen(archivo, prefijo, usuarioId, urlBase) {
  const nombre = nombreArchivo(prefijo, usuarioId, archivo);

  if (!supabaseListo) {
    fs.mkdirSync(carpetaLocal, { recursive: true });
    await fs.promises.writeFile(path.join(carpetaLocal, nombre), archivo.buffer);
    return `${urlBase}/uploads/${nombre}`;
  }

  // Las claves nuevas (sb_secret_...) van solo en "apikey". Las claves antiguas
  // (service_role, empiezan con "eyJ") también se envían en "Authorization".
  const cabeceras = {
    apikey: SUPABASE_KEY,
    'Content-Type': archivo.mimetype,
    'Cache-Control': 'max-age=31536000',
    'x-upsert': 'false',
  };
  if (SUPABASE_KEY.startsWith('eyJ')) {
    cabeceras.Authorization = `Bearer ${SUPABASE_KEY}`;
  }

  const respuesta = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${nombre}`, {
    method: 'POST',
    headers: cabeceras,
    body: archivo.buffer,
    signal: AbortSignal.timeout(30000),
  });

  if (!respuesta.ok) {
    // El mensaje que devuelve Supabase no se escribe en el registro ni se
    // reenvía al cliente, solo el código de estado HTTP (RC-013, regla S5145).
    console.error(`[Almacenamiento] Error al subir a Supabase: estado ${respuesta.status}`);
    const error = new Error(`No se pudo guardar la imagen (estado ${respuesta.status})`);
    error.status = 502;
    throw error;
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${nombre}`;
}

module.exports = { subirImagen, quitarBarrasFinales };
