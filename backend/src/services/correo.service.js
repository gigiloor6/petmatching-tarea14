require('dotenv').config();
const crypto = require('crypto');

// Envío de correos con la API HTTPS de Resend (no usa SMTP, así que funciona
// en hosts gratuitos como Render que bloquean los puertos SMTP).
// Usa el fetch nativo de Node 18+, no necesitas instalar ningún paquete.
//
// Si RESEND_API_KEY no está configurada, el servidor sigue funcionando igual
// y los correos solo se simulan en la consola.

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const resendConfigurado = !!RESEND_API_KEY;

if (!resendConfigurado) {
  console.warn('[Correo] RESEND_API_KEY no está configurada. Los correos solo se simularán en la consola.');
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const NOMBRE_REMITENTE = process.env.MAIL_FROM_NAME || process.env.SMTP_FROM_NAME || 'PetMatching';
// Sin dominio verificado en Resend, el único remitente permitido es onboarding@resend.dev
const CORREO_REMITENTE = process.env.RESEND_FROM || 'onboarding@resend.dev';

/**
 * Genera un código numérico de 6 dígitos para recuperar la contraseña.
 * Usa crypto.randomInt, un generador criptográficamente seguro, para que el
 * código no se pueda predecir (RC-010, regla S2245 de SonarQube).
 */
function generarCodigo() {
  return String(crypto.randomInt(100000, 1000000));
}

/** Genera un token largo y aleatorio para el link de verificación de correo. */
function generarTokenVerificacion() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Envía un correo con Resend.
 */
async function enviarCorreo({ para, asunto, html }) {
  if (!resendConfigurado) {
    console.log('┌─────────────────────────────────────────────────────');
    console.log('│ [Correo] Envío simulado (RESEND_API_KEY no configurada)');
    console.log(`│ Para:    ${para}`);
    console.log(`│ Asunto:  ${asunto}`);
    console.log('└─────────────────────────────────────────────────────');
    return { simulado: true };
  }

  const intentosMaximos = 3;
  let ultimoError = null;

  for (let intento = 1; intento <= intentosMaximos; intento++) {
    try {
      const respuesta = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${NOMBRE_REMITENTE} <${CORREO_REMITENTE}>`,
          to: [para],
          subject: asunto,
          html,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const datos = await respuesta.json().catch(() => ({}));

      if (respuesta.ok) {
        return datos; // { id: '...' }
      }

      ultimoError = new Error(datos.message || `Resend respondió con estado ${respuesta.status}`);
      // El mensaje que devuelve el servicio externo no se escribe en el registro,
      // solo el código de estado HTTP (RC-013, regla S5145 de SonarQube).
      console.error(`[Correo] Intento ${intento}/${intentosMaximos} fallido al enviar a ${para}: Resend respondió con estado ${respuesta.status}`);

      // Errores 4xx (clave inválida, dominio sin verificar, destinatario no permitido...)
      // no se arreglan reintentando. Solo se reintenta en 429 y 5xx.
      if (respuesta.status < 500 && respuesta.status !== 429) break;
    } catch (error) {
      ultimoError = error;
      console.error(`[Correo] Intento ${intento}/${intentosMaximos} fallido al enviar a ${para}:`, error.message);
    }

    if (intento < intentosMaximos) {
      await esperar(1000 * intento);
    }
  }

  // Un fallo al enviar el correo NUNCA debe tumbar el registro/login/recuperación.
  // Solo lo dejamos registrado en consola para poder diagnosticarlo.
  return { enviado: false, error: ultimoError?.message };
}

function plantillaBase(titulo, mensaje, codigo) {
  return `
  <div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
    <h2 style="color: #2c7a5b; margin-bottom: 4px;">PetMatching</h2>
    <h3 style="margin-top: 0;">${titulo}</h3>
    <p style="color: #333; font-size: 15px;">${mensaje}</p>
    <div style="background: #f2f6f4; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
      <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #2c7a5b;">${codigo}</span>
    </div>
    <p style="color: #888; font-size: 13px;">Este código vence en 15 minutos. Si tú no solicitaste esto, puedes ignorar este correo.</p>
  </div>`;
}

function plantillaLink(titulo, mensaje, url) {
  return `
  <div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
    <h2 style="color: #2c7a5b; margin-bottom: 4px;">PetMatching</h2>
    <h3 style="margin-top: 0;">${titulo}</h3>
    <p style="color: #333; font-size: 15px;">${mensaje}</p>
    <div style="text-align: center; margin: 24px 0;">
      <a href="${url}" style="background: #2c7a5b; color: #fff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: bold; display: inline-block;">Verificar mi correo</a>
    </div>
    <p style="color: #888; font-size: 13px;">Este link vence en 30 minutos y solo funciona una vez. Si tú no solicitaste esto, puedes ignorar este correo.</p>
    <p style="color: #aaa; font-size: 11px;">Si el botón no funciona, copia y pega este link en tu navegador:<br>${url}</p>
  </div>`;
}

const ServicioCorreo = {
  generarCodigo,
  generarTokenVerificacion,

  async enviarLinkVerificacion(email, token) {
    const urlBase = process.env.FRONTEND_URL || 'http://localhost:4200';
    const url = `${urlBase}/auth/verificar-correo?token=${token}&email=${encodeURIComponent(email)}`;
    return enviarCorreo({
      para: email,
      asunto: 'Verifica tu correo en PetMatching',
      html: plantillaLink(
        'Confirma tu cuenta',
        'Haz clic en el botón para verificar tu correo electrónico y activar tu cuenta:',
        url
      ),
    });
  },

  async enviarCodigoRecuperacion(email, codigo) {
    return enviarCorreo({
      para: email,
      asunto: 'Recupera tu contraseña en PetMatching',
      html: plantillaBase(
        'Recuperación de contraseña',
        'Usa este código para crear una nueva contraseña para tu cuenta:',
        codigo
      ),
    });
  },
};

module.exports = ServicioCorreo;
