
import { pool } from "./config/database.js";

export class PgStore {
  async init() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS monitors (
        id TEXT PRIMARY KEY,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      ALTER TABLE monitors
      ADD COLUMN IF NOT EXISTS user_id UUID
      REFERENCES users(id) ON DELETE CASCADE
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_monitors_user_id
      ON monitors(user_id)
    `);
  }

  // Obtener todos los monitores para las comprobaciones automáticas.
  async getAll() {
    const result = await pool.query(
      "SELECT data FROM monitors ORDER BY created_at"
    );

    return result.rows.map(row => row.data);
  }

  // Obtener únicamente los monitores de un usuario.
  async getByUser(userId) {
    const result = await pool.query(
      "SELECT data FROM monitors WHERE user_id = $1 ORDER BY created_at",
      [userId]
    );

    return result.rows.map(row => row.data);
  }

  // Buscar un monitor que pertenezca a un usuario.
  async getByIdForUser(id, userId) {
    const result = await pool.query(
      "SELECT data FROM monitors WHERE id = $1 AND user_id = $2",
      [id, userId]
    );

    return result.rows[0]?.data || null;
  }

  // Crear un monitor asociado a su propietario.
  async insert(monitor, userId) {
    await pool.query(
      `INSERT INTO monitors (id, user_id, data)
       VALUES ($1, $2, $3)`,
      [monitor.id, userId, JSON.stringify(monitor)]
    );
  }

  // Actualizar un monitor sin modificar los demás.
  async update(monitor) {
    await pool.query(
      `UPDATE monitors
       SET data = $2, updated_at = NOW()
       WHERE id = $1`,
      [monitor.id, JSON.stringify(monitor)]
    );
  }

  // Eliminar un monitor solo si pertenece al usuario.
  async deleteForUser(id, userId) {
    const result = await pool.query(
      "DELETE FROM monitors WHERE id = $1 AND user_id = $2",
      [id, userId]
    );

    return result.rowCount > 0;
  }
}
