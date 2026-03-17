import express from 'express';
import db from '../db/database.js';

const router = express.Router();

// Helper functions for date manipulation
const getNDaysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
};

const getNDaysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};

const todayStr = new Date().toISOString().split('T')[0];

router.get('/kpi', (req, res) => {
  try {
    // Verifica se ci sono dati. Usa l'ultima sinc per capirlo rapidamente
    const hasSyncLog = db.prepare('SELECT id FROM sync_logs LIMIT 1').get();
    if (!hasSyncLog) {
      return res.json({ empty: true });
    }

    // Saldo Cassa = Somma Movimenti Bancari (amount di solito è positivo per incassi, negativo per uscite in estratto conto)
    const saldoRow = db.prepare('SELECT SUM(amount) as saldo FROM bank_movements').get();
    const saldo = saldoRow.saldo || 0;

    // Da Incassare = Fatture CLIENTI (out_invoice, out_refund se negativa) NON PAGATE
    // in Odoo: out_invoice = fattura cliente. payment_state != 'paid' e != 'reversed'
    const incassareRow = db.prepare(`
      SELECT SUM(amount_residual) as total 
      FROM invoices 
      WHERE type IN ('out_invoice', 'out_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
    `).get();
    const daIncassare = incassareRow.total || 0;

    // Da Pagare = Fatture FORNITORI (in_invoice, in_refund) NON PAGATE
    const pagareRow = db.prepare(`
      SELECT SUM(amount_residual) as total 
      FROM invoices 
      WHERE type IN ('in_invoice', 'in_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
    `).get();
    const daPagare = pagareRow.total || 0;

    // Cash Flow Netto 30gg = Previsione Incassi prossimi 30gg - Previsione Uscite prossime 30gg
    const next30Days = getNDaysFromNow(30);
    
    // Previsione Incassi: Rate fatture clienti in scadenza
    const prevIncassiRow = db.prepare(`
      SELECT SUM(amount_residual) as total 
      FROM invoices 
      WHERE type IN ('out_invoice', 'out_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      AND due_date <= ?
    `).get(next30Days);
    const prevIncassi = prevIncassiRow.total || 0;

    // Previsione Spese: Rate fatture fornitori in scadenza
    const prevSpeseRow = db.prepare(`
      SELECT SUM(amount_residual) as total 
      FROM invoices 
      WHERE type IN ('in_invoice', 'in_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      AND due_date <= ?
    `).get(next30Days);
    const prevSpese = prevSpeseRow.total || 0;

    // (Aggiungere logica mock per costi ricorrenti qua)
    const ricorrentiRow = db.prepare(`
      SELECT SUM(amount) as total FROM recurring_costs
    `).get(); // Semplificazione: somma i ricorrenti senza calcolare pro-rata per 30gg per ora
    const costiRicorrentiMock = (ricorrentiRow.total || 0);

    const cashFlow30gg = prevIncassi - (prevSpese + costiRicorrentiMock);

    res.json({
      empty: false,
      kpis: {
        saldoCassa: saldo,
        daIncassare: daIncassare,
        daPagare: daPagare,
        cashFlow30gg: cashFlow30gg
      }
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/cashflow-chart', (req, res) => {
  try {
    const hasSyncLog = db.prepare('SELECT id FROM sync_logs LIMIT 1').get();
    if (!hasSyncLog) return res.json({ empty: true });

    const past30 = getNDaysAgo(30);
    const future30 = getNDaysFromNow(30);

    // Dati Storici (-30gg a oggi) aggregati per giorno
    const historicalResults = db.prepare(`
      SELECT date, SUM(amount) as daily_flow
      FROM bank_movements
      WHERE date >= ? AND date <= ?
      GROUP BY date
      ORDER BY date ASC
    `).all(past30, todayStr);

    // Dati Previsionali (oggi a +30gg) - basato su fatture e date di scadenza
    // Incassi previsti (fatture clienti residue)
    const inProjection = db.prepare(`
      SELECT due_date as date, SUM(amount_residual) as daily_in
      FROM invoices
      WHERE type IN ('out_invoice', 'out_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      AND due_date > ? AND due_date <= ?
      GROUP BY due_date
    `).all(todayStr, future30);

    // Spese previste (fatture fornitori residue)
    const outProjection = db.prepare(`
      SELECT due_date as date, SUM(amount_residual) as daily_out
      FROM invoices
      WHERE type IN ('in_invoice', 'in_refund') 
      AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      AND due_date > ? AND due_date <= ?
      GROUP BY due_date
    `).all(todayStr, future30);

    // Merge e Formattazione per Recharts
    const chartDataMap = new Map();

    // Inizializza asse dei tempi da -30 a +30 (non stringente, solo dove ci sono dati per ora per compattezza)
    
    // Accumulate Storico (Net Flow) come 'storico'
    historicalResults.forEach(r => {
      chartDataMap.set(r.date, { name: r.date, date: r.date, storico: r.daily_flow, previsione: null });
    });

    // Accumulate Futuro (In - Out) come 'previsione'
    inProjection.forEach(r => {
      if(!chartDataMap.has(r.date)) chartDataMap.set(r.date, { name: r.date, date: r.date, storico: null, previsione: 0 });
      chartDataMap.get(r.date).previsione += r.daily_in;
    });

    outProjection.forEach(r => {
      if(!chartDataMap.has(r.date)) chartDataMap.set(r.date, { name: r.date, date: r.date, storico: null, previsione: 0 });
      chartDataMap.get(r.date).previsione -= r.daily_out;
    });

    // Per tracciare linee cumulative continue (Simulazione saldo progressivo bancario vs atteso)
    // Scegliamo un punto di partenza per il saldo cassa a 30gg fa.
    let currentBalanceRow = db.prepare('SELECT SUM(amount) as current FROM bank_movements').get();
    let currentBalance = currentBalanceRow.current || 0;
    
    let chartArray = Array.from(chartDataMap.values()).sort((a,b) => a.date.localeCompare(b.date));

    // Trasformiamo i flussi netti giornalieri in SALDO cumulato
    // (Nota: in un sistema reale, dovremmo calcolare l'esatto saldo al giorno 0 storico. 
    // Qui calcoliamo forward il saldo per le previsioni, e riempiamo lo storico con il saldo back-propagato).
    let runBalance = currentBalance;
    
    // Calcolo bilancio futuro progressivo
    for(let i=0; i < chartArray.length; i++) {
        if (chartArray[i].date > todayStr) {
            runBalance += (chartArray[i].previsione || 0);
            chartArray[i].previsioneCumulative = runBalance;
        }
    }
    
    // Ri-costruiamo il formato semplice "Cash Flow Giornaliero Netto" per il grafico richiesto dal prompt (più leggibile delle line cumulative)
    let payload = chartArray.map(item => ({
       date: item.date,
       storico: item.storico !== null ? Math.round(item.storico * 100) / 100 : null,
       previsionale: item.previsione !== null ? Math.round(item.previsione * 100) / 100 : null,
    }));

    res.json({ empty: false, data: payload });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/top-receivables', (req, res) => {
  try {
    const invoices = db.prepare(`
      SELECT id, partner_name as partner, amount_residual as amount, due_date, date
      FROM invoices
      WHERE type IN ('out_invoice', 'out_refund') AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      ORDER BY amount_residual DESC
      LIMIT 5
    `).all();

    res.json({ empty: false, data: invoices.map(i => ({
      ...i,
      days_late: i.due_date ? Math.floor((new Date() - new Date(i.due_date)) / (1000 * 60 * 60 * 24)) : 0
    }))});
  } catch(error) { res.status(500).json({ error: error.message }); }
});

router.get('/top-payables', (req, res) => {
  try {
    const invoices = db.prepare(`
      SELECT id, partner_name as partner, amount_residual as amount, due_date, date
      FROM invoices
      WHERE type IN ('in_invoice', 'in_refund') AND payment_state IN ('not_paid', 'partial') AND amount_residual > 0
      ORDER BY amount_residual DESC
      LIMIT 5
    `).all();

    res.json({ empty: false, data: invoices.map(i => ({
      ...i,
      days_to_due: i.due_date ? Math.floor((new Date(i.due_date) - new Date()) / (1000 * 60 * 60 * 24)) : 0
    }))});
  } catch(error) { res.status(500).json({ error: error.message }); }
});

export default router;
