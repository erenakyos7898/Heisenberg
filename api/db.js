import { createClient } from '@libsql/client';

const db = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const { action, table } = req.query;

  try {
    if (req.method === 'GET') {
      const result = await db.execute(`SELECT * FROM ${table}`);
      return res.status(200).json(result.rows);
    } 
    
    if (req.method === 'POST') {
      const data = req.body;
      
      if (action === 'insert') {
        const keys = Object.keys(data);
        const values = Object.values(data).map(v => typeof v === 'object' ? JSON.stringify(v) : v);
        const placeholders = keys.map(() => '?').join(',');
        await db.execute({
          sql: `INSERT INTO ${table} (${keys.join(',')}) VALUES (${placeholders})`,
          args: values
        });
      } 
      else if (action === 'update') {
        const { id, ...updates } = data;
        const keys = Object.keys(updates);
        const values = Object.values(updates).map(v => typeof v === 'object' ? JSON.stringify(v) : v);
        const setClause = keys.map(k => `${k} = ?`).join(',');
        await db.execute({
          sql: `UPDATE ${table} SET ${setClause} WHERE id = ?`,
          args: [...values, id]
        });
      } 
      else if (action === 'delete') {
        await db.execute({
          sql: `DELETE FROM ${table} WHERE id = ?`,
          args: [data.id]
        });
      }
      return res.status(200).json({ success: true });
    }
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}