import xmlrpc from 'xmlrpc';
import db from '../db/database.js';

class OdooConnector {
  constructor() {
    this.refreshConfig();
  }

  refreshConfig() {
    this.url = process.env.ODOO_URL || 'http://localhost:8069';
    this.db = process.env.ODOO_DB || 'casafolino';
    this.username = process.env.ODOO_USER || 'admin';
    this.password = process.env.ODOO_API_KEY || ''; // Usually the API Key goes here in Odoo 14+
    this.uid = null;
    
    // Parse URL per determinare se usare https o http per il client xmlrpc
    try {
      const parsedUrl = new URL(this.url);
      const isHttps = parsedUrl.protocol === 'https:';
      const port = parsedUrl.port || (isHttps ? 443 : 80);
      
      const clientOptions = {
        host: parsedUrl.hostname,
        port: port,
        path: '/xmlrpc/2/common'
      };
      
      this.commonClient = isHttps ? xmlrpc.createSecureClient(clientOptions) : xmlrpc.createClient(clientOptions);
      
      const objectClientOptions = {
        host: parsedUrl.hostname,
        port: port,
        path: '/xmlrpc/2/object'
      };
      
      this.objectClient = isHttps ? xmlrpc.createSecureClient(objectClientOptions) : xmlrpc.createClient(objectClientOptions);
    } catch (e) {
      console.error("URL Odoo non valido nel file .env:", e.message);
    }
  }

  // Wrapper promisificato per xmlrpc client
  _callMethod(client, method, params) {
    return new Promise((resolve, reject) => {
      client.methodCall(method, params, (error, value) => {
        if (error) {
          reject(error);
        } else {
          resolve(value);
        }
      });
    });
  }

  async authenticate() {
    try {
      if (!this.commonClient) this.refreshConfig();
      if (!this.objectClient) throw new Error("Client Odoo non inizializzati. Controllare l'URL.");

      this.uid = await this._callMethod(this.commonClient, 'authenticate', [
        this.db,
        this.username,
        this.password,
        {}
      ]);

      if (!this.uid) {
        throw new Error('Autenticazione Odoo fallita. Controllare le credenziali.');
      }
      return this.uid;
    } catch (error) {
      console.error('Errore autenticazione Odoo:', error.message);
      throw error;
    }
  }

  async testConnection() {
    try {
      const uid = await this.authenticate();
      if (uid) {
        return { success: true, message: "Connessione a Odoo riuscita!" };
      }
      return { success: false, message: "Connessione fallita: credenziali non valide." };
    } catch (error) {
      return { success: false, message: `Errore di connessione: ${error.message}` };
    }
  }

  async searchRead(model, domain = [], fields = [], limit = null, offset = null) {
    if (!this.uid) {
      await this.authenticate();
    }
    
    const kwargs = {
      offset: offset || 0,
      fields: fields
    };
    
    if (limit) {
      kwargs.limit = limit;
    }

    try {
      const records = await this._callMethod(this.objectClient, 'execute_kw', [
        this.db,
        this.uid,
        this.password,
        model,
        'search_read',
        [domain],
        kwargs
      ]);
      return records;
    } catch (error) {
      console.error(`Errore durante la lettura dal modello ${model}:`, error.message);
      throw error;
    }
  }

  async syncInvoices() {
    let imported = 0, updated = 0;
    try {
      const fields = [
        'id', 'partner_id', 'amount_total', 'amount_residual',
        'invoice_date', 'invoice_date_due', 'payment_state',
        'currency_id', 'move_type', 'invoice_origin'
      ];
      // Solo fatture e note di credito (clienti e fornitori)
      const domain = [['move_type', 'in', ['out_invoice', 'in_invoice', 'out_refund', 'in_refund']], ['state', '=', 'posted']];
      
      const invoices = await this.searchRead('account.move', domain, fields);
      
      const stmt = db.prepare(`
        INSERT INTO invoices (
          odoo_id, type, partner_id, partner_name, amount_total, 
          amount_residual, date, due_date, payment_state, 
          currency, origin, synced_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now')
        )
        ON CONFLICT(odoo_id) DO UPDATE SET
          type = excluded.type,
          partner_id = excluded.partner_id,
          partner_name = excluded.partner_name,
          amount_total = excluded.amount_total,
          amount_residual = excluded.amount_residual,
          due_date = excluded.due_date,
          payment_state = excluded.payment_state,
          synced_at = excluded.synced_at
      `);

      const getStmt = db.prepare('SELECT id FROM invoices WHERE odoo_id = ?');

      db.transaction(() => {
        for (const inv of invoices) {
          const exists = getStmt.get(inv.id);
          
          stmt.run(
            inv.id,
            inv.move_type,
            inv.partner_id ? inv.partner_id[0] : null,
            inv.partner_id ? inv.partner_id[1] : null,
            inv.amount_total || 0,
            inv.amount_residual || 0,
            inv.invoice_date || null,
            inv.invoice_date_due || null,
            inv.payment_state || 'not_paid',
            inv.currency_id ? inv.currency_id[1] : null,
            inv.invoice_origin || null
          );

          if (exists) updated++;
          else imported++;
        }
      })();

      return { imported, updated, error: null };
    } catch (error) {
      return { imported, updated, error: error.message };
    }
  }

  async syncPayments() {
    let imported = 0, updated = 0;
    try {
      const fields = ['id', 'amount', 'date', 'payment_type', 'partner_id', 'state', 'name', 'journal_id'];
      const domain = [['state', '=', 'posted']];
      
      const payments = await this.searchRead('account.payment', domain, fields);
      
      const stmt = db.prepare(`
        INSERT INTO payments (
          odoo_id, amount, date, type, partner_id, 
          partner_name, state, ref, journal_id, synced_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now')
        )
        ON CONFLICT(odoo_id) DO UPDATE SET
          amount = excluded.amount,
          state = excluded.state,
          synced_at = excluded.synced_at
      `);

      const getStmt = db.prepare('SELECT id FROM payments WHERE odoo_id = ?');

      db.transaction(() => {
        for (const pay of payments) {
          const exists = getStmt.get(pay.id);
          
          stmt.run(
            pay.id,
            pay.amount || 0,
            pay.date || null,
            pay.payment_type || '',
            pay.partner_id ? pay.partner_id[0] : null,
            pay.partner_id ? pay.partner_id[1] : null,
            pay.state || '',
            pay.name || '',
            pay.journal_id ? pay.journal_id[0] : null
          );

          if (exists) updated++;
          else imported++;
        }
      })();

      return { imported, updated, error: null };
    } catch (error) {
      return { imported, updated, error: error.message };
    }
  }

  async syncPartners() {
    let imported = 0, updated = 0;
    try {
      const fields = ['id', 'name', 'vat', 'category_id', 'credit_limit', 'property_payment_term_id'];
      // Solo aziende
      const domain = [['is_company', '=', true]];
      
      const partners = await this.searchRead('res.partner', domain, fields);
      
      const stmt = db.prepare(`
        INSERT INTO partners (
          odoo_id, name, vat, category, credit_limit, payment_term, synced_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, datetime('now')
        )
        ON CONFLICT(odoo_id) DO UPDATE SET
          name = excluded.name,
          vat = excluded.vat,
          category = excluded.category,
          credit_limit = excluded.credit_limit,
          payment_term = excluded.payment_term,
          synced_at = excluded.synced_at
      `);
      
      const getStmt = db.prepare('SELECT id FROM partners WHERE odoo_id = ?');

      db.transaction(() => {
        for (const p of partners) {
          const exists = getStmt.get(p.id);
          
          stmt.run(
            p.id,
            p.name || '',
            p.vat || '',
            p.category_id && p.category_id.length > 0 ? JSON.stringify(p.category_id) : null,
            p.credit_limit || 0,
            p.property_payment_term_id ? p.property_payment_term_id[1] : null
          );

          if (exists) updated++;
          else imported++;
        }
      })();

      return { imported, updated, error: null };
    } catch (error) {
      return { imported, updated, error: error.message };
    }
  }

  async syncBankMovements() {
    let imported = 0, updated = 0;
    try {
      const fields = ['id', 'amount', 'date', 'partner_id', 'payment_ref', 'is_reconciled'];
      const domain = [];
      
      const movements = await this.searchRead('account.bank.statement.line', domain, fields);
      
      const stmt = db.prepare(`
        INSERT INTO bank_movements (
          odoo_id, amount, date, partner_name, ref, is_reconciled, synced_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, datetime('now')
        )
        ON CONFLICT(odoo_id) DO UPDATE SET
          amount = excluded.amount,
          is_reconciled = excluded.is_reconciled,
          synced_at = excluded.synced_at
      `);
      
      const getStmt = db.prepare('SELECT id FROM bank_movements WHERE odoo_id = ?');

      db.transaction(() => {
        for (const mov of movements) {
          const exists = getStmt.get(mov.id);
          
          stmt.run(
            mov.id,
            mov.amount || 0,
            mov.date || null,
            mov.partner_id ? mov.partner_id[1] : null,
            mov.payment_ref || '',
            mov.is_reconciled ? 1 : 0
          );

          if (exists) updated++;
          else imported++;
        }
      })();

      return { imported, updated, error: null };
    } catch (error) {
      return { imported, updated, error: error.message };
    }
  }

  async syncAll() {
    const startTime = Date.now();
    let totalImported = 0;
    let totalUpdated = 0;
    const errors = [];

    const logStmt = db.prepare(`
      INSERT INTO sync_logs (timestamp, model, records_imported, records_updated, errors, duration_ms)
      VALUES (datetime('now'), ?, ?, ?, ?, ?)
    `);

    // Helper per lanciare la sync ed effettuare logging
    const runSyncForModel = async (modelName, syncFn) => {
      const modelStart = Date.now();
      const result = await syncFn.call(this);
      const duration = Date.now() - modelStart;
      
      logStmt.run(
        modelName,
        result.imported,
        result.updated,
        result.error ? result.error : null,
        duration
      );

      totalImported += result.imported;
      totalUpdated += result.updated;
      if (result.error) errors.push(`[${modelName}] ${result.error}`);
    };

    try {
      // Refresh credentials before sync in case they changed in Settings
      this.refreshConfig();
      await this.authenticate();

      await runSyncForModel('res.partner', this.syncPartners);
      await runSyncForModel('account.move', this.syncInvoices);
      await runSyncForModel('account.payment', this.syncPayments);
      await runSyncForModel('account.bank.statement.line', this.syncBankMovements);

      // Aggiorna l'ultima sincronizzazione in settings
      const settingsStmt = db.prepare("INSERT INTO settings (key, value) VALUES ('last_sync', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
      settingsStmt.run();

    } catch (generalError) {
      console.error("Errore generico durante syncAll:", generalError);
      errors.push(`[General] ${generalError.message}`);
      
      logStmt.run('ALL', totalImported, totalUpdated, errors.join(' | '), Date.now() - startTime);
    }

    return {
      success: errors.length === 0,
      totalImported,
      totalUpdated,
      errors,
      duration: Date.now() - startTime
    };
  }
}

// Export singleton instance
const odooConnector = new OdooConnector();
export default odooConnector;
