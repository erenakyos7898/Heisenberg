import { createClient } from '@libsql/client';

// Turso Bağlantısı (Vercel'deki Environment Variables'tan çeker)
const db = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export default async function handler(req, res) {
  // CORS Ayarları (Tarayıcının API'ye erişebilmesi için)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { action, table } = req.query;

  try {
    // 1. VERİ ÇEKME (GET)
    if (req.method === 'GET') {
      if (!table) return res.status(400).json({ error: 'Table name is required' });
      
      const result = await db.execute(`SELECT * FROM ${table}`);
      return res.status(200).json(result.rows);
    } 
    
    // 2. VERİ EKLEME, GÜNCELLEME, SİLME (POST)
    if (req.method === 'POST') {
      const data = req.body;
      
      if (action === 'insert') {
        const keys = Object.keys(data);
        const values = Object.values(data).map(v => 
          typeof v === 'object' && v !== null ? JSON.stringify(v) : v
        );
        const placeholders = keys.map(() => '?').join(',');
        
        await db.execute({
          sql: `INSERT INTO ${table} (${keys.join(',')}) VALUES (${placeholders})`,
          args: values
        });
      } 
      else if (action === 'update') {
        const { id, ...updates } = data;
        const keys = Object.keys(updates);
        const values = Object.values(updates).map(v => 
          typeof v === 'object' && v !== null ? JSON.stringify(v) : v
        );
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
    // HATA YAKALAMA: Eğer bir sorun olursa Vercel loglarına ve F12 ekranına detaylı yazdır
    console.error("=== VERITABANI HATASI ===");
    console.error("Hata Mesajı:", error.message);
    console.error("Detaylar:", error.stack);

    return res.status(500).json({ 
      success: false,
      error: error.message,
      detay: error.stack // Bu kısım F12 Network sekmesinde görünecek
    });
  }
}