require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = process.env.PORT || 3000; // Use PORT from .env or default to 3000

// Configure your PostgreSQL connection using environment variables
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT, 10),
});

// Test the database connection
pool.connect((err, client, release) => {
  if (err) {
    return console.error('Error acquiring client', err.stack);
  }
  client.query('SELECT NOW()', (err, result) => {
    release(); // Release the client back to the pool
    if (err) {
      return console.error('Error executing query', err.stack);
    }
    console.log('Connected to PostgreSQL database:', result.rows[0].now);
  });
});

// Example route to fetch all users
app.get('/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users'); // Replace 'users' with your table name
    res.json(result.rows);
  } catch (err) {
    console.error('Error executing query', err.stack);
    res.status(500).send('Error fetching data from database');
  }
});

// New endpoint to get client name and balance by cedula
app.get('/consultar/:cedula', async (req, res) => {
  const { cedula } = req.params;
  try {
    // Assuming you have a 'clientes' table with 'cedula', 'nombre', and 'saldo' columns
    const result = await pool.query('SELECT nombre, saldo FROM clientes WHERE cedula = $1', [cedula]);
    if (result.rows.length > 0) {
      res.json(result.rows[0]);
    } else {
      res.status(404).send('Cliente no encontrado');
    }
  } catch (err) {
    console.error('Error executing query', err.stack);
    res.status(500).send('Error fetching client data from database');
  }
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
