import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db/database.js'; // Inizializza il database
import syncRoutes from './routes/sync.js';
import dashboardRoutes from './routes/dashboard.js';
import receivablesRoutes from './routes/receivables.js';
import forecastRoutes from './routes/forecast.js';
import categoriesRoutes from './routes/categories.js';
import scenariosRoutes from './routes/scenarios.js';
import recurringCostsRoutes from './routes/recurring-costs.js';
import reportsRoutes from './routes/reports.js';
import nRoutes from './routes/notifications.js';
import payablesRoutes from './routes/payables.js';
import dunningRoutes from './routes/dunning.js';
import cassaRoutes from './routes/cassa.js';
import partnersRoutes from './routes/partners.js';
import authRoutes from './routes/auth.js';
import { authMiddleware } from './middleware/auth.js';
import syncScheduler from './services/sync-scheduler.js';

// Load environment variables
dotenv.config({ path: '../.env' }); // Load from root dir or just .env

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client/dist')));

// Public Routes
app.use('/api/auth', authRoutes);

// Health check (Public)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Protect all other API routes
app.use('/api', authMiddleware);

// API Routes
app.use('/api/sync', syncRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/receivables', receivablesRoutes);
app.use('/api/forecast', forecastRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/scenarios', scenariosRoutes);
app.use('/api/recurring-costs', recurringCostsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/notifications', nRoutes);
app.use('/api/payables', payablesRoutes);
app.use('/api/dunning', dunningRoutes);
app.use('/api/cassa', cassaRoutes);
app.use('/api/partners', partnersRoutes);

// Fallback all other routes to React app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`🚀 Server in esecuzione su http://localhost:${PORT}`);
  // Avvia lo scheduler Odoo in background
  syncScheduler.start();
});
