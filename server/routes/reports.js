import express from 'express';
import db from '../db/database.js';
import PDFDocument from 'pdfkit';

const router = express.Router();

// Helper to generate CSV stream
const generateCSV = (res, filename, columns, rows) => {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    
    // Header
    res.write(columns.join(',') + '\n');
    
    // Rows
    rows.forEach(row => {
        const line = columns.map(col => {
            let val = row[col] === null || row[col] === undefined ? '' : row[col].toString();
            // Escape quotes and commas
            if (val.search(/("|,|\n)/g) >= 0) {
                val = `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        }).join(',');
        res.write(line + '\n');
    });
    
    res.end();
};

// GET /api/reports/export/invoices
router.get('/export/invoices', (req, res) => {
    try {
        const { from, to } = req.query;
        let query = `SELECT id, odoo_id, type, partner_name, amount_total, amount_residual, date, due_date, payment_state, origin FROM invoices WHERE 1=1`;
        const params = [];
        
        if (from) { query += ` AND date >= ?`; params.push(from); }
        if (to) { query += ` AND date <= ?`; params.push(to); }
        query += ` ORDER BY date DESC`;

        const rows = db.prepare(query).all(...params);
        if(rows.length === 0) return res.status(404).send('Nessun dato trovato per questo periodo.');

        const columns = ['id', 'odoo_id', 'type', 'partner_name', 'amount_total', 'amount_residual', 'date', 'due_date', 'payment_state', 'origin'];
        generateCSV(res, 'fatture_export', columns, rows);
    } catch (e) { res.status(500).send(e.message); }
});

// GET /api/reports/export/payments
router.get('/export/payments', (req, res) => {
    try {
        const { from, to } = req.query;
        let query = `SELECT id, odoo_id, amount, date, type, partner_name, state, ref FROM payments WHERE 1=1`;
        const params = [];
        if (from) { query += ` AND date >= ?`; params.push(from); }
        if (to) { query += ` AND date <= ?`; params.push(to); }
        query += ` ORDER BY date DESC`;

        const rows = db.prepare(query).all(...params);
        if(rows.length === 0) return res.status(404).send('Nessun dato trovato per questo periodo.');

        const columns = ['id', 'odoo_id', 'amount', 'date', 'type', 'partner_name', 'state', 'ref'];
        generateCSV(res, 'pagamenti_export', columns, rows);
    } catch (e) { res.status(500).send(e.message); }
});

// GET /api/reports/export/bank-movements
router.get('/export/bank-movements', (req, res) => {
    try {
        const { from, to } = req.query;
        let query = `SELECT id, odoo_id, amount, date, partner_name, ref, is_reconciled FROM bank_movements WHERE 1=1`;
        const params = [];
        if (from) { query += ` AND date >= ?`; params.push(from); }
        if (to) { query += ` AND date <= ?`; params.push(to); }
        query += ` ORDER BY date DESC`;

        const rows = db.prepare(query).all(...params);
        if(rows.length === 0) return res.status(404).send('Nessun dato trovato per questo periodo.');

        const columns = ['id', 'odoo_id', 'amount', 'date', 'partner_name', 'ref', 'is_reconciled'];
        generateCSV(res, 'movimenti_banca_export', columns, rows);
    } catch (e) { res.status(500).send(e.message); }
});

// POST /api/reports/weekly (PDF)
router.post('/weekly', (req, res) => {
    try {
        const doc = new PDFDocument({ margin: 50 });
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="Report_Settimanale_Flash.pdf"');
        doc.pipe(res);

        // Header
        doc.fontSize(24).font('Helvetica-Bold').fillColor('#5B6E4A').text('CasaFolino - Report Settimanale Flash', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(10).font('Helvetica').fillColor('#333333').text(`Generato il: ${new Date().toLocaleDateString('it-IT')}`, { align: 'center' });
        doc.moveDown(2);

        // Calcolo Saldo Cassa
        const cassaStatus = db.prepare('SELECT SUM(amount) as saldo FROM bank_movements').get();
        const saldoCassa = cassaStatus?.saldo || 0;

        // Estrazione Scaduto
        const scadutoRows = db.prepare(`SELECT SUM(amount_residual) as sum FROM invoices WHERE type IN ('out_invoice') AND due_date < date('now') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial')`).get();
        const scaduto = scadutoRows?.sum || 0;

        doc.fontSize(16).font('Helvetica-Bold').fillColor('#1F2937').text('KPI Principali');
        doc.moveDown(0.5);
        
        doc.fontSize(12).font('Helvetica')
           .text(`Saldo Cassa Attuale: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(saldoCassa)}`)
           .text(`Totale Credito Scaduto: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(scaduto)}`);
        
        doc.moveDown(2);

        // Estrazione Prossime Scadenze 7 Giorni (Uscite)
        doc.fontSize(16).font('Helvetica-Bold').fillColor('#1F2937').text('Prossimi Pagamenti 7 Giorni (Uscite)');
        doc.moveDown(0.5);

        const uscite7gg = db.prepare(`
            SELECT partner_name, due_date, amount_residual 
            FROM invoices 
            WHERE type IN ('in_invoice') AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
            AND due_date BETWEEN date('now') AND date('now', '+7 days')
            ORDER BY due_date ASC LIMIT 10
        `).all();

        if (uscite7gg.length === 0) {
            doc.fontSize(10).font('Helvetica-Oblique').text('Nessuna scadenza passiva imminente nei prossimi 7 giorni.');
        } else {
            uscite7gg.forEach(u => {
                doc.fontSize(10).font('Helvetica').text(`- ${new Date(u.due_date).toLocaleDateString('it-IT')} | ${u.partner_name} | ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(u.amount_residual)}`);
            });
        }

        doc.moveDown(2);
        doc.fontSize(10).font('Helvetica-Oblique').fillColor('#888').text('Fine del Report Flash', { align: 'center' });
        
        doc.end();
    } catch (e) {
        console.error(e);
        res.status(500).send("Errore durante la generazione PDF");
    }
});

// POST /api/reports/monthly (PDF)
router.post('/monthly', (req, res) => {
    try {
        const doc = new PDFDocument({ margin: 50 });
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="Report_Mensile_Tesoriere.pdf"');
        doc.pipe(res);

        doc.fontSize(24).font('Helvetica-Bold').fillColor('#5B6E4A').text('CasaFolino - Report Mensile Completo', { align: 'center' });
        doc.moveDown(2);

        // We can inject more analytics later (DSO, DPO etc)
        doc.fontSize(16).font('Helvetica-Bold').fillColor('#1F2937').text('Analisi Indici (KPI)');
        doc.moveDown(0.5);
        
        // Calcolo DSO stimato globale
        const dsoQuery = db.prepare(`SELECT AVG(julianday(due_date) - julianday(date)) as avg_dso FROM invoices WHERE type IN ('out_invoice') AND payment_state = 'paid'`).get();
        const dso = dsoQuery && dsoQuery.avg_dso ? Math.round(dsoQuery.avg_dso) : 'N/D';

        doc.fontSize(12).font('Helvetica').text(`DSO Medio (Gg Incasso): ${dso}`);
        doc.moveDown(2);

        doc.fontSize(16).font('Helvetica-Bold').text('Top 10 Debiti Aperti (Uscite)');
        doc.moveDown(0.5);
        const topUscite = db.prepare(`SELECT partner_name, amount_residual FROM invoices WHERE type IN ('in_invoice') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial') ORDER BY amount_residual DESC LIMIT 10`).all();
        topUscite.forEach(u => doc.fontSize(10).font('Helvetica').text(`- ${u.partner_name}: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(u.amount_residual)}`));

        doc.moveDown(2);
        
        doc.fontSize(16).font('Helvetica-Bold').text('Top 10 Crediti Aperti (Entrate)');
        doc.moveDown(0.5);
        const topEntrate = db.prepare(`SELECT partner_name, amount_residual FROM invoices WHERE type IN ('out_invoice') AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial') ORDER BY amount_residual DESC LIMIT 10`).all();
        topEntrate.forEach(u => doc.fontSize(10).font('Helvetica').text(`- ${u.partner_name}: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(u.amount_residual)}`));

        doc.moveDown(3);
        doc.fontSize(10).font('Helvetica-Oblique').fillColor('#888').text('Confidenziale CasaFolino', { align: 'center' });

        doc.end();
    } catch (e) {
        console.error(e);
        res.status(500).send("Errore durante la generazione PDF");
    }
});

export default router;
