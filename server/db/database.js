import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import initDefaultCategories from './init-categories.js';
import initDefaultRecurringCosts from './init-recurring-costs.js';
import { initBaseScenario } from './init-scenarios.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'treasury.db');
const schemaPath = path.join(__dirname, 'schema.sql');

// Inizializza il database SQLite
const db = new Database(dbPath, { verbose: console.log });
db.pragma('journal_mode = WAL');

// Applica lo schema al database
try {
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);
  console.log('✅ Schema del database applicato con successo.');
  
  // Popola categorie di default se non esistono
  initDefaultCategories(db);
  
  // Popola costi ricorrenti base di CasaFolino
  initDefaultRecurringCosts(db);
  
  // Popola scenario base se non esiste
  initBaseScenario(db);
} catch (error) {
  console.error("❌ Errore durante l'applicazione dello schema o inizializzazione DB:", error);
}

// Chiude il database alla chiusura dell'applicazione
process.on('exit', () => db.close());
process.on('SIGHUP', () => process.exit(128 + 1));
process.on('SIGINT', () => process.exit(128 + 2));
process.on('SIGTERM', () => process.exit(128 + 15));

export default db;
