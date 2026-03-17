import express from 'express';
import db from '../db/database.js';
import { generateForecast } from '../services/forecast.js';

const router = express.Router();

// GET all scenarios
router.get('/', (req, res) => {
  try {
    const scenarios = db.prepare('SELECT * FROM scenarios ORDER BY is_base DESC, updated_at DESC').all();
    res.json(scenarios);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST new scenario
router.post('/', (req, res) => {
  try {
    const { name, modifications_json, is_base } = req.body;
    const stmt = db.prepare('INSERT INTO scenarios (name, is_base, modifications_json, created_at, updated_at) VALUES (?, ?, ?, datetime(\'now\'), datetime(\'now\'))');
    const info = stmt.run(name, is_base ? 1 : 0, modifications_json || '[]');
    res.json({ id: info.lastInsertRowid, name, is_base, modifications_json });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update scenario
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, modifications_json } = req.body;
    
    // Non permettiamo di modificare il nome della base
    const current = db.prepare('SELECT is_base FROM scenarios WHERE id = ?').get(id);
    if (current && current.is_base) {
        return res.status(400).json({ error: "Cannot modify base scenario" });
    }

    const stmt = db.prepare('UPDATE scenarios SET name = ?, modifications_json = ?, updated_at = datetime(\'now\') WHERE id = ?');
    stmt.run(name, modifications_json || '[]', id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE scenario
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const current = db.prepare('SELECT is_base FROM scenarios WHERE id = ?').get(id);
    if (current && current.is_base) {
        return res.status(400).json({ error: "Cannot delete base scenario" });
    }
    
    db.prepare('DELETE FROM scenarios WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/scenarios/:id/forecast
// Computes forecast based on scenario modifications
router.get('/:id/forecast', (req, res) => {
  try {
    const { id } = req.params;
    const horizon = req.query.horizon || '90d';
    let horizonDays = 90;
    
    if (horizon === '30d') horizonDays = 30;
    else if (horizon === '13w') horizonDays = 91;
    else if (horizon === '6m') horizonDays = 180;
    else if (horizon === '12m') horizonDays = 365;

    let modifications = [];
    if (id !== 'base') {
        const scenario = db.prepare('SELECT modifications_json, is_base FROM scenarios WHERE id = ?').get(id);
        if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
        
        if (!scenario.is_base && scenario.modifications_json) {
            modifications = JSON.parse(scenario.modifications_json);
        }
    }

    const forecastData = generateForecast(horizonDays, modifications);
    
    // Aggregation (daily is fine if < 60 days, otherwise weekly/monthly mapping)
    // We send weekly aggregated data to avoid enormous payloads for charts? 
    // The requirement is Comparative graph up to 3 scenarios overlaid. 
    // Sending daily data is usually fine for 90 days UI charting.
    // If >90d we summarize by week to improve performance in React.
    
    let processedData = forecastData.forecast;
    
    // Compress into weekly buckets if > 90 days to respect data payload constraints
    if (horizonDays > 90) {
        const weeklyMap = {};
        forecastData.forecast.forEach(day => {
            const dateObj = new Date(day.date);
            // Get Monday of the week
            const dayNum = dateObj.getDay();
            const diff = dateObj.getDate() - dayNum + (dayNum == 0 ? -6:1);
            const monday = new Date(dateObj.setDate(diff)).toISOString().split('T')[0];
            
            if (!weeklyMap[monday]) {
                weeklyMap[monday] = {
                    date: monday,
                    startBalance: day.startBalance, // first day of week
                    inTotal: 0,
                    outTotal: 0,
                    endBalance: day.endBalance, // will update sequentially
                    inDetails: [],
                    outDetails: []
                };
            }
            weeklyMap[monday].inTotal += day.inTotal;
            weeklyMap[monday].outTotal += day.outTotal;
            weeklyMap[monday].endBalance = day.endBalance;
            // Note: we're dropping detailed invoices here to save bandwidth for large sets.
        });
        processedData = Object.values(weeklyMap).sort((a,b) => a.date.localeCompare(b.date));
    }
    
    res.json({
        modifications_applied: modifications.length,
        currentBalance: forecastData.currentBalance,
        data: processedData
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
