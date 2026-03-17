import express from 'express';
import db from '../db/database.js';

const router = express.Router();

// GET all recurring costs
router.get('/', (req, res) => {
  try {
    const costs = db.prepare(`
      SELECT rc.*, c.name as category_name, c.color as category_color 
      FROM recurring_costs rc
      LEFT JOIN categories c ON rc.category_id = c.id
      ORDER BY rc.name ASC
    `).all();
    res.json(costs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST new recurring cost
router.post('/', (req, res) => {
  try {
    const { name, amount, frequency, payment_day, start_date, end_date, category_id, notes } = req.body;
    
    // Validate payment_day
    let pDay = parseInt(payment_day);
    if (isNaN(pDay) || pDay < 1) pDay = 1;
    if (pDay > 28) pDay = 28; // Cap at 28 to avoid month-end issues (Feb)

    const stmt = db.prepare(`
      INSERT INTO recurring_costs (name, amount, frequency, payment_day, start_date, end_date, category_id, notes) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const info = stmt.run(name, amount, frequency, pDay, start_date || new Date().toISOString().split('T')[0], end_date || null, category_id || null, notes || '');
    res.json({ id: info.lastInsertRowid, success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update recurring cost
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, amount, frequency, payment_day, start_date, end_date, category_id, notes } = req.body;
    
    let pDay = parseInt(payment_day);
    if (isNaN(pDay) || pDay < 1) pDay = 1;
    if (pDay > 28) pDay = 28;

    const stmt = db.prepare(`
      UPDATE recurring_costs 
      SET name = ?, amount = ?, frequency = ?, payment_day = ?, start_date = ?, end_date = ?, category_id = ?, notes = ?
      WHERE id = ?
    `);
    
    stmt.run(name, amount, frequency, pDay, start_date, end_date || null, category_id || null, notes || '', id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE recurring cost
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM recurring_costs WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
