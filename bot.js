// Importa las librerías necesarias
require('dotenv').config(); // Carga las variables de entorno desde el archivo .env
const {
    default: makeWASocket,
    proto,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const express = require('express');
const { Pool } = require('pg');
const utilidades = require('./utilidades.js'); // Asumiendo que utilidades.js está en el mismo directorio

// --- Configuración del Servidor Express y Base de Datos (similar a index.js) ---
const app = express();
const puerto = process.env.PUERTO || 3000;

const pool = new Pool({
    user: process.env.DB_USUARIO,
    host: process.env.DB_HOST,
    database: process.env.DB_NOMBRE,
    password: process.env.DB_CONTRASENA,
    port: parseInt(process.env.DB_PUERTO, 10),
});

// Prueba la conexión a la base de datos
pool.connect((error_conexion, cliente, liberar_cliente) => {
    if (error_conexion) {
        return console.error('Error al obtener cliente', error_conexion.stack);
    }
    cliente.query('SELECT NOW()', (error_consulta, resultado) => {
        liberar_cliente();
        if (error_consulta) {
            return console.error('Error al ejecutar consulta', error_consulta.stack);
        }
        console.log('Conectado a la base de datos PostgreSQL:', resultado.rows[0].now);
    });
});

// Endpoint para consultar cliente (copiado de index.js)
app.get('/consultar/:cedula', async (req, res) => {
    const { cedula } = req.params;
    try {
        const resultado = await pool.query('SELECT nombre, saldo FROM clientes WHERE cedula = $1', [cedula]);
        if (resultado.rows.length > 0) {
            res.json(resultado.rows[0]);
        } else {
            res.status(404).send('Cliente no encontrado');
        }
    } catch (error) {
        console.error('Error al ejecutar consulta', error.stack);
        res.status(500).send('Error al obtener datos del cliente de la base de datos');
    }
});

// --- Configuración del Bot de WhatsApp ---

/**
 * Función para iniciar el bot de WhatsApp.
 * Configura la conexión, maneja eventos y procesa mensajes.
 */
async function iniciarBot() {
    // Obtiene la última versión de Baileys
    const { version, isLatest } = await fetchLatestBaileysVersion();

    // Configura el estado de autenticación usando archivos
    const { state, saveCreds } = await useMultiFileAuthState('sesion-bot-whatsapp');

    // Crea una instancia del cliente de WhatsApp
    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: true, // Muestra el código QR en la terminal para escanear
        defaultQueryTimeoutMs: undefined,
    });

    // Evento: Cuando se genera un nuevo código QR
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            // Si la desconexión fue intencional, no se reconecta
            if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) {
                console.log('Reconectando...');
                await iniciarBot(); // Intenta reconectar
            } else {
                console.log('Sesión cerrada. Por favor, escanee el código QR nuevamente.');
                // Aquí podrías implementar lógica para eliminar las credenciales si es necesario
            }
        } else if (connection === 'open') {
            console.log('Conexión abierta!');
        }
    });

    // Evento: Cuando se guardan las credenciales (después de iniciar sesión)
    sock.ev.on('creds.update', saveCreds);

    // Evento: Cuando se recibe un mensaje
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0]; // Tomamos el primer mensaje por simplicidad

        // Ignora mensajes que no son de chat o que son de estado
        if (!msg.message || msg.key.fromMe || !msg.message.extendedTextMessage) return;

        const mensajeRecibido = msg.message.extendedTextMessage.text.trim().toUpperCase();
        const numeroRemitente = msg.key.remoteJid; // Número del remitente (ej: '5219998887777@s.whatsapp.net')

        console.log(`Mensaje recibido de ${numeroRemitente}: ${mensajeRecibido}`);

        // Verifica si el mensaje es un comando para consultar saldo
        if (mensajeRecibido.startsWith('SALDO ')) {
            const partes = mensajeRecibido.split(' ');
            if (partes.length === 2) {
                const cedulaConsulta = partes[1];

                try {
                    // Realiza la consulta a la base de datos usando el endpoint de Express
                    const respuestaApi = await fetch(`http://localhost:${puerto}/consultar/${cedulaConsulta}`);
                    const datosCliente = await respuestaApi.json();

                    if (respuestaApi.ok) {
                        const mensajeRespuesta = `Cliente: ${datosCliente.nombre}\nSaldo: ${datosCliente.saldo}`;
                        await sock.sendMessage(numeroRemitente, { text: mensajeRespuesta });
                    } else {
                        await sock.sendMessage(numeroRemitente, { text: datosCliente.message || 'Error al consultar el saldo.' });
                    }
                } catch (error) {
                    console.error('Error al procesar la consulta de saldo:', error);
                    await sock.sendMessage(numeroRemitente, { text: 'Ocurrió un error interno al procesar tu solicitud.' });
                }
            } else {
                await sock.sendMessage(numeroRemitente, { text: 'Formato incorrecto. Usa: SALDO <cedula>' });
            }
        }
    });

    // Inicia el servidor Express
    app.listen(puerto, () => {
        console.log(`Servidor escuchando en http://localhost:${puerto}`);
    });
}

// Llama a la función para iniciar el bot
iniciarBot().catch(err => console.error("Error al iniciar el bot:", err));
