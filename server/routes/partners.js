import express from 'express';
import db from '../db/database.js';
import PDFDocument from 'pdfkit';

const router = express.Router();

// GET /api/partners — ricerca partner
router.get('/', (req, res) => {
    try {
        const { search, type } = req.query;
        let queryParams = [];

        // Dobbiamo determinare il totale Dare e Avere.
        // Fattura Attiva (out_invoice) => Dare (+)
        // Fattura Passiva (in_invoice) => Avere (-)
        // Pagamento Incassato (inbound) => Avere (-)
        // Pagamento Effettuato (outbound) => Dare (+)
        // Tuttavia, nel nostro DB usiamo:
        // bank_movements.amount (positivo in entrata/incasso -> AVERE per il cliente)
        // bank_movements.amount (negativo in uscita/pagamento -> DARE per il fornitore)

        let baseQuery = `
            SELECT p.id, p.odoo_id, p.name, p.vat, p.category,
            COALESCE(
              (SELECT SUM(amount_total) FROM invoices WHERE partner_id = p.odoo_id AND type IN ('out_invoice', 'out_refund')), 0
            ) + COALESCE(
              (SELECT SUM(ABS(amount)) FROM bank_movements WHERE partner_name = p.name AND amount < 0), 0
            ) as totale_dare,
            
            COALESCE(
              (SELECT SUM(amount_total) FROM invoices WHERE partner_id = p.odoo_id AND type IN ('in_invoice', 'in_refund')), 0
            ) + COALESCE(
              (SELECT SUM(amount) FROM bank_movements WHERE partner_name = p.name AND amount > 0), 0
            ) as totale_avere
            
            FROM partners p WHERE 1=1
        `;

        if (search && search.length >= 3) {
            baseQuery += ` AND (p.name LIKE ? OR p.vat LIKE ?)`;
            queryParams.push(`%${search}%`, `%${search}%`);
        }

        // Tipo filtro
        if (type === 'customer') {
            baseQuery += ` AND p.category LIKE '%customer%'`;
        } else if (type === 'supplier') {
            baseQuery += ` AND p.category LIKE '%supplier%'`;
        }

        baseQuery += ` ORDER BY p.name ASC LIMIT 50`;

        const partners = db.prepare(baseQuery).all(...queryParams);
        
        // Calcola saldo finale e badge
        const enriched = partners.map(p => {
            const isCustomer = p.category?.includes('customer');
            const isSupplier = p.category?.includes('supplier');
            let tipoString = 'Sconosciuto';
            if (isCustomer && isSupplier) tipoString = 'Entrambi';
            else if (isCustomer) tipoString = 'Cliente';
            else if (isSupplier) tipoString = 'Fornitore';

            return {
                ...p,
                tipoString,
                saldo: p.totale_dare - p.totale_avere
            };
        });

        res.json({ data: enriched });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/partners/:id/ledger — partitario completo
router.get('/:id/ledger', (req, res) => {
    try {
        const partner = db.prepare(`SELECT * FROM partners WHERE id = ?`).get(req.params.id);
        if (!partner) return res.status(404).json({ error: 'Partner non trovato' });

        // Uniamo le fatture e i movimenti bancari
        // Fatture Clienti (Dare)
        const in_out_invoices = db.prepare(`
            SELECT date, origin as doc_ref, type as doc_type, 
                   IIF(type IN ('out_invoice', 'out_refund'), amount_total, 0) as dare, 
                   IIF(type IN ('in_invoice', 'in_refund'), amount_total, 0) as avere 
            FROM invoices WHERE partner_id = ?
        `).all(partner.odoo_id);

        // Movimenti Bancari (Incassi = Avere, Pagamenti a fornitori = Dare)
        const bank_movs = db.prepare(`
            SELECT date, ref as doc_ref, 'bank_movement' as doc_type, 
                   IIF(amount < 0, ABS(amount), 0) as dare, 
                   IIF(amount > 0, amount, 0) as avere 
            FROM bank_movements WHERE partner_name = ?
        `).all(partner.name);

        let ledger = [...in_out_invoices, ...bank_movs].map(r => ({
            ...r,
            doc_type_label: r.doc_type === 'out_invoice' ? 'Fattura Cliente' 
                          : r.doc_type === 'in_invoice' ? 'Fattura Fornitore' 
                          : r.doc_type === 'bank_movement' && r.dare > 0 ? 'Pagamento Emesso'
                          : r.doc_type === 'bank_movement' && r.avere > 0 ? 'Incasso Ricevuto'
                          : r.doc_type
        }));

        // Ordina temporalmente
        ledger.sort((a,b) => new Date(a.date) - new Date(b.date));

        // Progressive Balance
        let progressivo = 0;
        let total_dare = 0;
        let total_avere = 0;

        ledger = ledger.map(l => {
            progressivo += (l.dare - l.avere);
            total_dare += l.dare;
            total_avere += l.avere;
            return {
                ...l,
                saldo: progressivo
            };
        });

        res.json({
            partner,
            ledger,
            totali: { total_dare, total_avere, saldo_finale: progressivo }
        });

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/partners/:id/open-invoices
router.get('/:id/open-invoices', (req, res) => {
    try {
        const partner = db.prepare(`SELECT odoo_id FROM partners WHERE id = ?`).get(req.params.id);
        if(!partner) return res.status(404).json({error: 'Non trovato'});

        const invoices = db.prepare(`
            SELECT id, origin, date, due_date, amount_total, amount_residual, type, payment_state,
            CAST(julianday(date('now')) - julianday(due_date) AS INTEGER) as days_late
            FROM invoices
            WHERE partner_id = ? AND amount_residual > 0 AND payment_state IN ('not_paid', 'partial')
            ORDER BY due_date ASC
        `).all(partner.odoo_id);

        res.json({ data: invoices });
    } catch(e) { res.status(500).json({error: e.message}) }
});

// GET /api/partners/:id/payments
router.get('/:id/payments', (req, res) => {
    try {
        const partner = db.prepare(`SELECT name FROM partners WHERE id = ?`).get(req.params.id);
        if(!partner) return res.status(404).json({error: 'Non trovato'});

        const movs = db.prepare(`
            SELECT id, date, ref, amount, is_reconciled
            FROM bank_movements
            WHERE partner_name = ?
            ORDER BY date DESC
        `).all(partner.name);

        res.json({ data: movs.map(m => ({ ...m, type: m.amount > 0 ? 'Incasso' : 'Pagamento' })) });
    } catch(e) { res.status(500).json({error: e.message}) }
});

// GET /api/partners/:id/export-pdf
router.get('/:id/export-pdf', (req, res) => {
    try {
        const partner = db.prepare(`SELECT * FROM partners WHERE id = ?`).get(req.params.id);
        if(!partner) return res.status(404).json({error: 'Non trovato'});

        // Recuperiamo il ledger esattamente come la rotta JSON
        const in_out_invoices = db.prepare(`
            SELECT date, origin as doc_ref, type as doc_type, 
                   IIF(type IN ('out_invoice', 'out_refund'), amount_total, 0) as dare, 
                   IIF(type IN ('in_invoice', 'in_refund'), amount_total, 0) as avere 
            FROM invoices WHERE partner_id = ?
        `).all(partner.odoo_id);

        const bank_movs = db.prepare(`
            SELECT date, ref as doc_ref, 'bank_movement' as doc_type, 
                   IIF(amount < 0, ABS(amount), 0) as dare, 
                   IIF(amount > 0, amount, 0) as avere 
            FROM bank_movements WHERE partner_name = ?
        `).all(partner.name);

        let ledger = [...in_out_invoices, ...bank_movs].map(r => ({
            ...r,
            doc_type_label: r.doc_type === 'out_invoice' ? 'Fattura Cliente' 
                          : r.doc_type === 'in_invoice' ? 'Fattura Fornitore' 
                          : r.doc_type === 'bank_movement' && r.dare > 0 ? 'Pagamento Emesso'
                          : r.doc_type === 'bank_movement' && r.avere > 0 ? 'Incasso Ricevuto'
                          : r.doc_type
        }));
        ledger.sort((a,b) => new Date(a.date) - new Date(b.date));
        
        let progressivo = 0;
        ledger = ledger.map(l => {
            progressivo += (l.dare - l.avere);
            return { ...l, saldo: progressivo };
        });

        // Crea PDF
        const doc = new PDFDocument({ margin: 40, size: 'A4' });
        const filename = `Partitario_${partner.name.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;

        res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-type', 'application/pdf');

        doc.pipe(res);

        // Header
        doc.fontSize(20).text(`Partitario Contabile`, { align: 'center' });
        doc.moveDown();
        doc.fontSize(12).font('Helvetica-Bold').text(`Partner: ${partner.name}`);
        if (partner.vat) doc.font('Helvetica').text(`P.IVA/CF: ${partner.vat}`);
        doc.text(`Data Stampa: ${new Date().toLocaleDateString('it-IT')}`);
        doc.moveDown(2);

        // Table Header
        const startY = doc.y;
        doc.font('Helvetica-Bold').fontSize(10);
        doc.text('Data', 40, startY, { width: 60 });
        doc.text('Documento', 100, startY, { width: 120 });
        doc.text('Causale', 220, startY, { width: 100 });
        doc.text('Dare', 320, startY, { width: 70, align: 'right' });
        doc.text('Avere', 390, startY, { width: 70, align: 'right' });
        doc.text('Saldo', 460, startY, { width: 80, align: 'right' });
        
        doc.moveTo(40, startY + 15).lineTo(550, startY + 15).stroke();
        
        let currentY = startY + 25;
        doc.font('Helvetica').fontSize(9);

        const formatCurr = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val);

        ledger.forEach((r) => {
            if (currentY > 750) {
                doc.addPage();
                currentY = 50;
            }
            const dateStr = new Date(r.date).toLocaleDateString('it-IT');
            const docRef = r.doc_ref || '-';
            
            doc.text(dateStr, 40, currentY, { width: 60 });
            doc.text(docRef, 100, currentY, { width: 120 });
            doc.text(r.doc_type_label, 220, currentY, { width: 100 });
            doc.text(r.dare > 0 ? formatCurr(r.dare) : '-', 320, currentY, { width: 70, align: 'right' });
            doc.text(r.avere > 0 ? formatCurr(r.avere) : '-', 390, currentY, { width: 70, align: 'right' });
            
            // Colore saldo (PDFKit supporta fill color, ma per semplicità teniamo nero)
            doc.text(formatCurr(r.saldo), 460, currentY, { width: 80, align: 'right' });
            
            currentY += 15;
        });

        doc.moveTo(40, currentY + 5).lineTo(550, currentY + 5).stroke();
        doc.font('Helvetica-Bold').fontSize(11).text(`Saldo Finale: ${formatCurr(progressivo)}`, 40, currentY + 15, { align: 'right' });

        doc.end();

    } catch(e) { 
        res.status(500).json({error: e.message}); 
    }
});

// GET /api/partners/:id — KPI profilazione
router.get('/:id', (req, res) => {
    try {
        const p = db.prepare(`SELECT * FROM partners WHERE id = ?`).get(req.params.id);
        if(!p) return res.status(404).json({error:'Not found'});

        // DSO
        const dsoQuery = db.prepare(`SELECT AVG(julianday(due_date) - julianday(date)) as val FROM invoices WHERE partner_id=? AND type='out_invoice'`).get(p.odoo_id);
        const dso = dsoQuery?.val ? Math.round(dsoQuery.val) : 0;
        
        // DPO
        const dpoQuery = db.prepare(`SELECT AVG(julianday(due_date) - julianday(date)) as val FROM invoices WHERE partner_id=? AND type='in_invoice'`).get(p.odoo_id);
        const dpo = dpoQuery?.val ? Math.round(dpoQuery.val) : 0;

        // Esposizione (attiva)
        const expQuery = db.prepare(`SELECT SUM(amount_residual) as val FROM invoices WHERE partner_id=? AND amount_residual>0 AND type IN ('out_invoice','out_refund') AND payment_state IN ('not_paid', 'partial')`).get(p.odoo_id);
        const exposure = expQuery?.val || 0;

        res.json({ ...p, kpi: { dso, dpo, exposure } });
    } catch(e) { res.status(500).json({error:e.message}) }
});

export default router;
