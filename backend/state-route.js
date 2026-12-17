// Smart Kitchen state route. VPS backend (smart-kitchen-backend, PM2, 127.0.0.1:3017)
// me ye route jodo. Frontend https://test.codeair.tech/smart-kitchen-api/state
// par GET aur POST karta hai. Data MySQL database smart_kitchen me save hota hai.
//
// Pehle table banao (ek baar):
// CREATE TABLE IF NOT EXISTS app_state (
//   id INT PRIMARY KEY,
//   state JSON NOT NULL,
//   updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
// );
//
// Istemaal: registerStateRoute(app, db, requireAuth) jaha app Express app hai aur
// db mysql2 pool hai jo smart_kitchen database se juda hai.

export function registerStateRoute(app, db, requireAuth) {
  app.get('/state', requireAuth(db), async (req, res) => {
    try {
      const [rows] = await db.query('SELECT state, updated_at FROM app_state WHERE id = 1');
      if (!rows.length) return res.json({ok: true, state: null});
      const state = typeof rows[0].state === 'string' ? JSON.parse(rows[0].state) : rows[0].state;
      res.json({ok: true, state, updated_at: rows[0].updated_at});
    } catch (e) {
      res.status(500).json({ok: false, error: String(e.message || e)});
    }
  });

  app.post('/state', requireAuth(db), async (req, res) => {
    try {
      const state = req.body && req.body.state;
      if (!state || typeof state !== 'object') {
        return res.status(400).json({ok: false, error: 'state required'});
      }
      await db.query(
        'INSERT INTO app_state (id, state) VALUES (1, ?) ON DUPLICATE KEY UPDATE state = VALUES(state)',
        [JSON.stringify(state)]
      );
      // Leads, clients, quotations, invoices tables me bhi mirror karo
      // taaki records alag se query ho sakein. Table ke column naam
      // maujooda schema ke hisaab se milao, id aur data JSON rakho.
      res.json({ok: true, saved_at: new Date().toISOString()});
    } catch (e) {
      res.status(500).json({ok: false, error: String(e.message || e)});
    }
  });
}
