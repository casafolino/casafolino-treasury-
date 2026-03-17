import express from 'express';
import db from '../db/database.js';
import nodemailer from 'nodemailer';

const router = express.Router();

// GET /api/dunning/:invoiceId (Storico solleciti)
router.get('/:invoiceId', (req, res) => {
    try {
        const logs = db.prepare('SELECT * FROM dunning_logs WHERE invoice_id = ? ORDER BY sent_at DESC').all(req.params.invoiceId);
        res.json(logs);
    } catch (e) { res.status(500).json({error: e.message}); }
});

// POST /api/dunning/generate/:invoiceId
router.post('/generate/:invoiceId', (req, res) => {
    try {
        const id = req.params.invoiceId;
        const invoice = db.prepare('SELECT amount_residual, partner_name, origin, due_date FROM invoices WHERE id = ?').get(id);
        
        if(!invoice) return res.status(404).json({ error: "Fattura non trovata" });

        const formattedAmount = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(invoice.amount_residual);
        const formattedDate = new Date(invoice.due_date).toLocaleDateString('it-IT');

        const subject = `Sollecito pagamento fattura n. ${invoice.origin || id} — CasaFolino Srls`;
        const body = `Gentile Amministrazione di ${invoice.partner_name},

con la presente vi contattiamo cordialmente per segnalare che la fattura n. ${invoice.origin || id}, con scadenza originaria in data ${formattedDate}, risulta ad oggi non ancora saldata per un importo residuo pari a ${formattedAmount}.

Vi invitiamo a provvedere al saldo nel più breve tempo possibile. Qualora il pagamento fosse stato già disposto, vi preghiamo di non tenere conto della presente comunicazione.

Di seguito le nostre coordinate bancarie:
IBAN: IT00 A000 0000 0000 0000 0000 000 (Inserire IBAN Reale CasaFolino)
Banca: Banca Esempio S.p.A.

Restiamo a disposizione per qualsiasi chiarimento.

Cordiali Saluti,
Amministrazione e Tesoreria
CasaFolino Srls`;

        res.json({ subject, body });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/dunning/log/:invoiceId
router.post('/log/:invoiceId', (req, res) => {
    try {
        const { method, details } = req.body; // e.g. "email", "copied_to_clipboard"
        const result = db.prepare('INSERT INTO dunning_logs (invoice_id, sent_at, method, details) VALUES (?, datetime("now"), ?, ?)')
          .run(req.params.invoiceId, method || 'unknown', details || '');
        
        res.json({ success: true, id: result.lastInsertRowid });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/dunning/send-email/:invoiceId
router.post('/send-email/:invoiceId', async (req, res) => {
    try {
        const id = req.params.invoiceId;
        const { to, subject, body } = req.body;

        if (!to || !subject || !body) {
            return res.status(400).json({ error: "Mancano parametri (to, subject, body)" });
        }

        const host = process.env.SMTP_HOST;
        const port = process.env.SMTP_PORT || 587;
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;

        if (!host || !user || !pass) {
            return res.status(500).json({ error: "Credenziali SMTP non configurate in .env" });
        }

        const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port == 465, // true for 465, false for other ports
            auth: { user, pass },
        });

        // Send mail
        const info = await transporter.sendMail({
            from: `"CasaFolino Treasury" <${user}>`,
            to,
            subject,
            text: body,
        });

        // Logga l'azione
        db.prepare('INSERT INTO dunning_logs (invoice_id, sent_at, method, details) VALUES (?, datetime("now"), ?, ?)')
          .run(id, 'smtp_email', `Inviata a ${to} (Message-ID: ${info.messageId})`);

        res.json({ success: true, messageId: info.messageId });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

export default router;
