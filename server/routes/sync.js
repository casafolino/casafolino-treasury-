import express from 'express';
import odooConnector from '../services/odoo-connector.js';
import syncScheduler from '../services/sync-scheduler.js';
import db from '../db/database.js';

const router = express.Router();

// GET /api/sync/status — ritorna ultimo sync log e stato scheduler
router.get('/status', (req, res) => {
  try {
    const schedulerStatus = syncScheduler.getStatus();
    
    // Prendi le ultime 5 operazioni di sync (raggruppate mentalmente come ultimo ciclo)
    // Meglio: prendi i log dell'ultimo timestamp distinto o gli ultimi record
    const logs = db.prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 5').all();
    
    const lastSyncSetting = db.prepare("SELECT value FROM settings WHERE key = 'last_sync'").get();

    res.json({
      scheduler: schedulerStatus,
      lastSyncDate: lastSyncSetting ? lastSyncSetting.value : null,
      recentLogs: logs
    });
  } catch (error) {
    console.error("Errore fetch status:", error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/sync/run — esegue sync manuale
router.post('/run', async (req, res) => {
  try {
    const result = await syncScheduler.runNow();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/sync/test-connection — testa connessione Odoo
router.post('/test-connection', async (req, res) => {
  try {
    // Se vengono passate nuove credenziali per testarle senza salvarle ancora
    // Aggiorniamo le credenziali nel connettore process.env al volo (solo se fornite)
    if (req.body && req.body.url) {
      process.env.ODOO_URL = req.body.url;
      process.env.ODOO_DB = req.body.db;
      process.env.ODOO_USER = req.body.user;
      process.env.ODOO_API_KEY = req.body.apiKey;
      odooConnector.refreshConfig();
    }
    
    const result = await odooConnector.testConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
