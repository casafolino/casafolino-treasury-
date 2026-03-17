import odooConnector from './odoo-connector.js';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

class SyncScheduler {
  constructor() {
    this.intervalId = null;
    this.isRunning = false;
    this.isSyncingNow = false;
  }

  start() {
    if (this.isRunning) return;
    
    // Leggi l'intervallo dal .env, default 15 minuti
    const intervalMinutes = parseInt(process.env.SYNC_INTERVAL_MINUTES || '15', 10);
    const intervalMs = intervalMinutes * 60 * 1000;

    console.log(`⏱ Avvio scheduler sincronizzazione. Intervallo: ${intervalMinutes} minuti.`);
    
    this.intervalId = setInterval(() => {
      this.runNow();
    }, intervalMs);
    
    this.isRunning = true;
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('⏱ Scheduler di sincronizzazione fermato.');
    }
    this.isRunning = false;
  }

  async runNow() {
    if (this.isSyncingNow) {
      console.log('⚠️ Sincronizzazione già in corso, salto questo ciclo.');
      return { status: 'already_running' };
    }

    this.isSyncingNow = true;
    console.log('🔄 Sincronizzazione con Odoo avviata...');

    try {
      const result = await odooConnector.syncAll();
      if (result.success) {
        console.log(`✅ Sincronizzazione completata in ${result.duration}ms. Importati: ${result.totalImported}, Aggiornati: ${result.totalUpdated}`);
      } else {
        console.error(`❌ Sincronizzazione parziale o fallita:`, result.errors);
      }
      return result;
    } catch (error) {
      console.error('❌ Errore critico durante la sincronizzazione:', error);
      return { success: false, errors: [error.message] };
    } finally {
      this.isSyncingNow = false;
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      isSyncingNow: this.isSyncingNow
    };
  }
}

const syncScheduler = new SyncScheduler();
export default syncScheduler;
