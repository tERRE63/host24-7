import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

pool.on('error', (err) => {
    console.error('Error inesperado en PostgreSQL:', err);
});

export async function testDatabase() {
    const result = await pool.query('SELECT NOW()');
    console.log('PostgreSQL conectado correctamente:', result.rows[0].now);
}