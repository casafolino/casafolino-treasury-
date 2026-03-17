import express from 'express';
import db from '../db/database.js';

const router = express.Router();

// GET /api/payables/kpi
router.get('/kpi', (req, res) => {
    try {
        const kpi = { totale_scaduto: 0, dpo_medio: 0, num_scadute: 0, importo_7gg: 0 };

        // Totale e count scaduto passivo (uscite)
        const scadutoRow = db.prepare(`
            SELECT 
                SUM(amount_residual) as total, 
                COUNT(id) as count 
            FROM invoices 
            WHERE type IN ('in_invoice') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial') AND due_date < date('now')
        `).get();
        kpi.totale_scaduto = scadutoRow?.total || 0;
        kpi.num_scadute = scadutoRow?.count || 0;

        // Importo in scadenza prossimi 7 giorni passivo
        const inScadenzaRow = db.prepare(`
            SELECT SUM(amount_residual) as total 
            FROM invoices 
            WHERE type IN ('in_invoice') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial') AND due_date BETWEEN date('now') AND date('now', '+7 days')
        `).get();
        kpi.importo_7gg = inScadenzaRow?.total || 0;

        // DPO Medio Aziendale (calcolato su fatture passive pagate)
        const dpoRow = db.prepare(`
            SELECT AVG(julianday(due_date) - julianday(date)) as avg_dpo 
            FROM invoices 
            WHERE type IN ('in_invoice') AND payment_state = 'paid'
        `).get();
        kpi.dpo_medio = dpoRow?.avg_dpo ? Math.round(dpoRow.avg_dpo) : 0;

        res.json(kpi);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/payables/partner/:id (DPO specifico)
router.get('/partner/:id', (req, res) => {
    try {
        const dpoRow = db.prepare(`
            SELECT AVG(julianday(due_date) - julianday(date)) as avg_dpo 
            FROM invoices 
            WHERE type IN ('in_invoice') AND payment_state = 'paid' AND partner_id = ?
        `).get(req.params.id);
        res.json({ dpo: dpoRow?.avg_dpo ? Math.round(dpoRow.avg_dpo) : 'N/D' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/payables
router.get('/', (req, res) => {
    try {
        const { state, search } = req.query;
        let query = "SELECT * FROM invoices WHERE type IN ('in_invoice') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial')";
        const params = [];

        if (state === 'Scadute') {
            query += " AND due_date < date('now')";
        } else if (state === 'In Scadenza') {
            query += " AND due_date BETWEEN date('now') AND date('now', '+7 days')";
        } else if (state === 'A Termine') {
            query += " AND due_date > date('now', '+7 days')";
        }

        if (search) {
            query += " AND (partner_name LIKE ? OR origin LIKE ?)";
            params.push(`%${search}%`, `%${search}%`);
        }

        query += " ORDER BY due_date ASC";
        const invoices = db.prepare(query).all(...params);

        // Aggiunta Logica Payment Scheduling Recommendation
        const enrichedInvoices = invoices.map(inv => {
            const today = new Date();
            today.setHours(0,0,0,0);
            const due = new Date(inv.due_date);
            const diffTime = due - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            let suggestion = "";
            let action_type = ""; // 'urgent', 'imminent', 'scheduled'

            if (diffDays < 0) {
                suggestion = `URGENTE — Scaduta da ${Math.abs(diffDays)} giorni`;
                action_type = "urgent";
            } else if (diffDays <= 7) {
                suggestion = "Pagare subito";
                action_type = "imminent";
            } else {
                // Suggerito 3 giorni prima
                const suggestedDate = new Date(due);
                suggestedDate.setDate(suggestedDate.getDate() - 3);
                suggestion = `Consigliato pagare il ${suggestedDate.toLocaleDateString('it-IT')}`;
                action_type = "scheduled";
            }

            return { ...inv, payment_suggestion: suggestion, action_type };
        });

        res.json(enrichedInvoices);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
