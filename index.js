require('dotenv').config(); // Carga las variables de entorno desde el archivo .env
const express = require('express');
const { Pool } = require('pg');

const app = express();
const puerto = process.env.PUERTO || 3000; // Usa PUERTO de .env o el predeterminado 3000

// Configura tu conexión a PostgreSQL usando variables de entorno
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
    liberar_cliente(); // Libera el cliente de vuelta al pool
    if (error_consulta) {
      return console.error('Error al ejecutar consulta', error_consulta.stack);
    }
    console.log('Conectado a la base de datos PostgreSQL:', resultado.rows[0].now);
  });
});

// Ruta de ejemplo para obtener todos los usuarios
app.get('/usuarios', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM usuarios'); // Reemplaza 'usuarios' con el nombre de tu tabla
    res.json(resultado.rows);
  } catch (error) {
    console.error('Error al ejecutar consulta', error.stack);
    res.status(500).send('Error al obtener datos de la base de datos');
  }
});

// Nuevo endpoint para obtener el nombre y saldo del cliente por cédula
app.get('/consultar/:cedula', async (req, res) => {
  const { cedula } = req.params;
  try {
    // Asumiendo que tienes una tabla 'clientes' con columnas 'cedula', 'nombre' y 'saldo'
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

app.listen(puerto, () => {
  console.log(`Servidor escuchando en http://localhost:${puerto}`);
});
