import express from 'express';
import db from '../db/database.js';

const router = express.Router();

router.get('/', (req, res) => {
    try {
        // 1. SALDO TOTALE
        const saldoRow = db.prepare('SELECT SUM(amount) as saldo FROM bank_movements').get();
        const saldoTotale = saldoRow?.saldo || 0;

        // 2. SALDO PER CONTO (Fallback to single account since journal_id is missing from schema)
        const saldiPerConto = [
            { id: 'main', nome: 'Conto Principale Unico', saldo: saldoTotale }
        ];

        // 3. GRAFICO SPARKLINE (ultimi 30 giorni)
        const past30 = new Date();
        past30.setDate(past30.getDate() - 30);
        const past30Str = past30.toISOString().split('T')[0];

        // Fetch daily net flows
        const dailyFlows = db.prepare(`
            SELECT date, SUM(amount) as net_flow
            FROM bank_movements
            WHERE date >= ?
            GROUP BY date
            ORDER BY date ASC
        `).all(past30Str);

        // Fetch the starting balance BEFORE past30
        const startingBalanceRow = db.prepare(`
            SELECT SUM(amount) as saldo
            FROM bank_movements
            WHERE date < ?
        `).get(past30Str);
        let runningBalance = startingBalanceRow?.saldo || 0;

        const sparklineMap = new Map();
        // pre-fill last 30 days
        for (let i = 0; i < 30; i++) {
            const d = new Date();
            d.setDate(d.getDate() - (29 - i));
            sparklineMap.set(d.toISOString().split('T')[0], 0);
        }

        dailyFlows.forEach(f => {
            if (sparklineMap.has(f.date)) {
                sparklineMap.set(f.date, f.net_flow);
            }
        });

        const sparkline = [];
        sparklineMap.forEach((flow, date) => {
            runningBalance += flow;
            sparkline.push({ date, balance: Math.round(runningBalance * 100) / 100 });
        });

        // 4. TABELLA ULTIMI 50 MOVIMENTI
        // We lack a running balance historically column so we can estimate it or just deliver list.
        // Actually, let's just do a reverse running balance from current total, or pure list.
        const ultimiMovimenti = db.prepare(`
            SELECT id, date, ref, partner_name, amount
            FROM bank_movements
            ORDER BY date DESC, id DESC
            LIMIT 50
        `).all();

        // Calculate trailing running balance for the latest 50
        let currentIterativeBalance = saldoTotale;
        const movimentiConSaldo = ultimiMovimenti.map(mov => {
            const row = { ...mov, balance: Math.round(currentIterativeBalance * 100) / 100 };
            currentIterativeBalance -= mov.amount; // going backwards in time
            return row;
        });

        res.json({
            saldoTotale,
            saldiPerConto,
            sparkline,
            ultimiMovimenti: movimentiConSaldo
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
