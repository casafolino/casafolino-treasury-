import express from 'express';
import { generateForecast, getIndicators } from '../services/forecast.js';

const router = express.Router();

router.get('/', (req, res) => {
  try {
    const { horizon } = req.query; // 30d, 13w, 6m, 12m
    
    let days = 30;
    if (horizon === '13w') days = 13 * 7;
    else if (horizon === '6m') days = 180;
    else if (horizon === '12m') days = 365;

    const data = generateForecast(days);
    
    // Raggruppamento risultati in base all'orizzonte
    let aggregatedForecast = [];
    if (horizon === '30d') {
       // Nessun raggruppamento (giornaliero)
       aggregatedForecast = data.forecast;
    } else if (horizon === '13w') {
       // Raggruppa per settimane
       let currentWeek = null;
       data.forecast.forEach((day, index) => {
           if (index % 7 === 0) {
               if (currentWeek) aggregatedForecast.push(currentWeek);
               currentWeek = {
                   date: `Settimana del ${day.date}`,
                   startBalance: day.startBalance,
                   inTotal: 0,
                   outTotal: 0,
                   inDetails: [],
                   outDetails: []
               };
           }
           currentWeek.inTotal += day.inTotal;
           currentWeek.outTotal += day.outTotal;
           currentWeek.endBalance = day.endBalance; // prende l'ultimo della settimana
           currentWeek.inDetails.push(...day.inDetails);
           currentWeek.outDetails.push(...day.outDetails);
       });
       if(currentWeek) aggregatedForecast.push(currentWeek);
    } else {
       // Raggruppa per mesi (6m o 12m)
       let currentMonth = null;
       let currentMonthPrefix = null;
       
       data.forecast.forEach(day => {
           const monthPrefix = day.date.substring(0, 7); // yyyy-mm
           if (monthPrefix !== currentMonthPrefix) {
               if (currentMonth) aggregatedForecast.push(currentMonth);
               currentMonthPrefix = monthPrefix;
               currentMonth = {
                   date: `Mese ${monthPrefix}`,
                   startBalance: day.startBalance,
                   inTotal: 0,
                   outTotal: 0,
                   inDetails: [],
                   outDetails: []
               };
           }
           currentMonth.inTotal += day.inTotal;
           currentMonth.outTotal += day.outTotal;
           currentMonth.endBalance = day.endBalance;
           currentMonth.inDetails.push(...day.inDetails);
           currentMonth.outDetails.push(...day.outDetails);
       });
       if (currentMonth) aggregatedForecast.push(currentMonth);
    }

    res.json({
      currentBalance: data.currentBalance,
      forecast: aggregatedForecast
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/indicators', (req, res) => {
  try {
    const indicators = getIndicators();
    res.json(indicators);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
