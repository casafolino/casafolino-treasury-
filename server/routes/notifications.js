import express from 'express';
import db from '../db/database.js';

const router = express.Router();

// Get all notification settings
router.get('/settings', (req, res) => {
  try {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    rows.forEach(r => settings[r.key] = r.value);
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Save notification settings
router.put('/settings', (req, res) => {
  try {
    const settings = req.body; // Expects a key-value object
    
    // Using a transaction to save all settings keys
    const insertOrUpdate = db.transaction((configObj) => {
      const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
      for (const [k, v] of Object.entries(configObj)) {
        // Only save string values
        stmt.run(k, v ? v.toString() : '');
      }
    });

    insertOrUpdate(settings);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Test Telegram integration
router.post('/test-telegram', async (req, res) => {
  try {
    const { bot_token, chat_id } = req.body;
    
    if (!bot_token || !chat_id) {
       return res.status(400).json({ success: false, message: "Token o Chat ID mancante" });
    }

    const text = encodeURIComponent("🔔 Test Notifiche: CasaFolino Treasury App è collegata correttamente al tuo canale Telegram!");
    const url = `https://api.telegram.org/bot${bot_token}/sendMessage?chat_id=${chat_id}&text=${text}`;
    
    const response = await fetch(url);
    const data = await response.json();

    if (data.ok) {
       res.json({ success: true, message: "Messaggio inviato con successo!" });
    } else {
       res.status(400).json({ success: false, message: `Errore Telegram: ${data.description}` });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
