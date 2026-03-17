import express from 'express';
import db from '../db/database.js';

const router = express.Router();

// GET all categories
router.get('/', (req, res) => {
  try {
    const categories = db.prepare('SELECT * FROM categories ORDER BY type, name').all();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST new category
router.post('/', (req, res) => {
  try {
    const { name, type, color, rules_json } = req.body;
    const stmt = db.prepare('INSERT INTO categories (name, type, color, rules_json) VALUES (?, ?, ?, ?)');
    const info = stmt.run(name, type, color, rules_json || '[]');
    res.json({ id: info.lastInsertRowid, name, type, color, rules_json });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update category
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, type, color, rules_json } = req.body;
    const stmt = db.prepare('UPDATE categories SET name = ?, type = ?, color = ?, rules_json = ? WHERE id = ?');
    stmt.run(name, type, color, rules_json || '[]', id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE category
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    // Evita di eliminare la default "Non Categorizzato"
    const cat = db.prepare('SELECT name FROM categories WHERE id = ?').get(id);
    if (cat && cat.name === 'Non Categorizzato') {
        return res.status(400).json({ error: "Cannot delete default category" });
    }
    
    db.prepare('UPDATE invoices SET category_id = NULL WHERE category_id = ?').run(id);
    db.prepare('UPDATE payments SET category_id = NULL WHERE category_id = ?').run(id);
    db.prepare('UPDATE bank_movements SET category_id = NULL WHERE category_id = ?').run(id);
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET Analytics
// Params: period = month|quarter|year|custom, from=?, to=?
router.get('/analytics', (req, res) => {
    try {
        const { period, from, to } = req.query;
        let dateFilter = '';
        let params = [];
        
        let startDate = from;
        let endDate = to;
        const today = new Date();
        const y = today.getFullYear();
        const m = today.getMonth();

        if (period === 'month') {
            startDate = new Date(y, m, 1).toISOString().substring(0, 10);
            endDate = new Date(y, m + 1, 0).toISOString().substring(0, 10);
        } else if (period === 'quarter') {
            const q = Math.floor(m / 3);
            startDate = new Date(y, q * 3, 1).toISOString().substring(0, 10);
            endDate = new Date(y, q * 3 + 3, 0).toISOString().substring(0, 10);
        } else if (period === 'year') {
            startDate = new Date(y, 0, 1).toISOString().substring(0, 10);
            endDate = new Date(y, 11, 31).toISOString().substring(0, 10);
        } else if (!startDate || !endDate) {
            startDate = new Date(y, 0, 1).toISOString().substring(0, 10);
            endDate = new Date().toISOString().substring(0, 10);
        }

        dateFilter = 'date >= ? AND date <= ?';
        params = [startDate, endDate];

        // 1. Fetch bank movements joined with categories (Cash-based analytics)
        // This is a simplified cash flow view vs accrual view. We will mix bank_movements.
        const txs = db.prepare(`
            SELECT b.amount, c.name as category_name, c.type as category_type, c.color as category_color, b.date
            FROM bank_movements b
            LEFT JOIN categories c ON b.category_id = c.id
            WHERE b.${dateFilter}
        `).all(...params);

        // Map data
        let totalIn = 0;
        let totalOut = 0;
        const categoryMap = {};

        txs.forEach(tx => {
            const catName = tx.category_name || 'Non Categorizzato';
            const catType = tx.amount >= 0 ? 'Entrata' : 'Uscita'; // determine implicit type if no category
            const color = tx.category_color || '#BDC3C7';
            
            if (tx.amount >= 0) totalIn += tx.amount;
            else totalOut += Math.abs(tx.amount);

            if (!categoryMap[catName]) {
                categoryMap[catName] = { name: catName, type: tx.category_type || catType, color, amount: 0 };
            }
            categoryMap[catName].amount += Math.abs(tx.amount);
        });

        const breakdownIn = Object.values(categoryMap).filter(c => c.type === 'Entrata' && c.amount > 0).sort((a,b)=>b.amount-a.amount);
        const breakdownOut = Object.values(categoryMap).filter(c => c.type === 'Uscita' && c.amount > 0).sort((a,b)=>b.amount-a.amount);

        // Trend mensile (In vs Out ultimi 12 mesi)
        const trendMensile = db.prepare(`
            SELECT strftime('%Y-%m', date) as mese, 
                   SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as entrata,
                   SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END) as uscita
            FROM bank_movements
            WHERE date >= date('now', '-12 months')
            GROUP BY strftime('%Y-%m', date)
            ORDER BY mese ASC
        `).all();

        // Linee di singola categoria (selezionabile via api / ui, ma portiamo tutto il timeseries)
        const categoryTrend = db.prepare(`
            SELECT c.name as cat_name, strftime('%Y-%m', b.date) as mese, SUM(ABS(b.amount)) as amount
            FROM bank_movements b
            JOIN categories c ON b.category_id = c.id
            WHERE b.date >= date('now', '-12 months')
            GROUP BY cat_name, mese
        `).all();
        
        const catTrendMap = {};
        categoryTrend.forEach(row => {
            if (!catTrendMap[row.cat_name]) catTrendMap[row.cat_name] = [];
            catTrendMap[row.cat_name].push({ mese: row.mese, amount: row.amount });
        });

        res.json({
            period: { startDate, endDate },
            totals: { in: totalIn, out: totalOut },
            breakdownIn,
            breakdownOut,
            trendMensile,
            categoryTrend: catTrendMap
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
