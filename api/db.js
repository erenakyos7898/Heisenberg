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
    // --- VERİTABANI SIFIRLAMA VE TABLO OLUŞTURMA (KURULUM) ---
    if (req.method === 'GET' && action === 'init') {
      const tables = [
        "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE, pass TEXT, role TEXT, balance REAL DEFAULT 0, btc TEXT, usdt TEXT, notifications TEXT);",
        "CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, category TEXT, title TEXT, seller TEXT, price REAL, details TEXT, image TEXT, status TEXT, isAdmin INTEGER, includedInfo TEXT, rejectReason TEXT, network TEXT, type TEXT, country TEXT, bin TEXT, last4 TEXT, issuer TEXT, state TEXT, city TEXT, zip TEXT);",
        "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, userId TEXT, itemName TEXT, price REAL, details TEXT, date TEXT, status TEXT);",
        "CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, userId TEXT, username TEXT, subject TEXT, messages TEXT, status TEXT);",
        "CREATE TABLE IF NOT EXISTS apps (id TEXT PRIMARY KEY, userId TEXT, username TEXT, name TEXT, tg TEXT, status TEXT);",
        "CREATE TABLE IF NOT EXISTS deposits (id TEXT PRIMARY KEY, userId TEXT, username TEXT, amount REAL, txid TEXT, time TEXT, status TEXT, date TEXT);",
        "CREATE TABLE IF NOT EXISTS withdrawals (id TEXT PRIMARY KEY, userId TEXT, username TEXT, amount REAL, method TEXT, address TEXT, status TEXT, date TEXT);",
        "CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, usdtAddress TEXT, btcAddress TEXT, favicon TEXT, theme_mode TEXT, primary_color TEXT);"
      ];

      for (let q of tables) {
        await db.execute(q);
      }

      // Admini varsayılan olarak ekle
      await db.execute("INSERT OR IGNORE INTO users (id, username, pass, role, balance, notifications) VALUES ('1', 'Admin', 'Pralogorad12321', 'admin', 1000, '[]');");

      return res.status(200).json({ success: true, message: "Tablolar ve Admin basariyla olusturuldu!" });
    }

    // --- VERİ ÇEKME (GET) ---
    if (req.method === 'GET') {
      if (!table) return res.status(400).json({ error: 'Table name is required' });
      const result = await db.execute(`SELECT * FROM ${table}`);
      return res.status(200).json(result.rows);
    } 
    
    // --- VERİ EKLEME, GÜNCELLEME, SİLME (POST) ---
    if (req.method === 'POST') {
      const data = req.body;
      
      if (action === 'insert') {
        const keys = Object.keys(data);
        const values = Object.values(data).map(v => typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
        const placeholders = keys.map(() => '?').join(',');
        
        await db.execute({
          sql: `INSERT INTO ${table} (${keys.join(',')}) VALUES (${placeholders})`,
          args: values
        });
      } 
      else if (action === 'update') {
        const { id, ...updates } = data;
        const keys = Object.keys(updates);
        const values = Object.values(updates).map(v => typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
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

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error("=== VERITABANI HATASI ===", error.message);
    return res.status(500).json({ success: false, error: error.message, detay: error.stack });
  }
}