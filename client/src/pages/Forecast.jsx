import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { TrendingUp, AlertTriangle, Activity, ChevronDown, ChevronRight, RefreshCw, Calendar } from 'lucide-react';

// Helpers
const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val || 0);

// Componente Riga Tabella Espandibile
const ExpandableRow = ({ item, isExpanded, toggleExpand }) => {
  return (
    <>
      <tr className={`border-b border-gray-100 hover:bg-gray-50/50 cursor-pointer ${isExpanded ? 'bg-olive/5' : ''}`} onClick={toggleExpand}>
        <td className="py-3 px-4 flex items-center gap-2">
          {item.inDetails.length > 0 || item.outDetails.length > 0 ? (isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span className="w-4"></span>}
          <span className="font-medium text-charcoal">{item.date}</span>
        </td>
        <td className="py-3 px-4 text-right text-charcoal/70">{formatCurrency(item.startBalance)}</td>
        <td className="py-3 px-4 text-right text-semantic-green font-medium">+{formatCurrency(item.inTotal)}</td>
        <td className="py-3 px-4 text-right text-semantic-red font-medium">-{formatCurrency(item.outTotal)}</td>
        <td className="py-3 px-4 text-right font-bold text-charcoal">{formatCurrency(item.endBalance)}</td>
      </tr>
      
      {isExpanded && (item.inDetails.length > 0 || item.outDetails.length > 0) && (
        <tr className="bg-gray-50">
          <td colSpan="5" className="p-0">
             <div className="py-3 px-10 text-sm border-b border-gray-200">
               {/* Dettaglio Entrate */}
               {item.inDetails.length > 0 && (
                 <div className="mb-4">
                   <h4 className="font-semibold text-semantic-green mb-2 flex items-center gap-1">Entrate Previste ({item.inDetails.length})</h4>
                   <ul className="space-y-1">
                     {item.inDetails.map((det, i) => (
                       <li key={i} className="flex justify-between text-charcoal/80">
                         <span>{det.partner_name || 'Incasso'} <span className="text-xs text-charcoal/50">({det.origin}) - Prob: {Math.round(det.probability*100)}%</span></span>
                         <span className="font-medium text-semantic-green">+{formatCurrency(det.probableAmount)}</span>
                       </li>
                     ))}
                   </ul>
                 </div>
               )}

               {/* Dettaglio Uscite */}
               {item.outDetails.length > 0 && (
                 <div>
                   <h4 className="font-semibold text-semantic-red mb-2 flex items-center gap-1">Uscite Previste ({item.outDetails.length})</h4>
                   <ul className="space-y-1">
                     {item.outDetails.map((det, i) => (
                       <li key={i} className="flex justify-between text-charcoal/80">
                         <span>{det.origin || det.partner_name || 'Spesa'} <span className="text-xs text-charcoal/50">{det.isRecurring ? '(Ricorrente)' : '(Fornitore)'}</span></span>
                         <span className="font-medium text-semantic-red">-{formatCurrency(det.amount_residual)}</span>
                       </li>
                     ))}
                   </ul>
                 </div>
               )}
             </div>
          </td>
        </tr>
      )}
    </>
  );
};

const Forecast = () => {
  const [horizon, setHorizon] = useState('30d'); // 30d, 13w, 6m, 12m
  const [threshold, setThreshold] = useState(10000); // 10k default limit
  const [loading, setLoading] = useState(true);
  
  const [forecastData, setForecastData] = useState([]);
  const [indicators, setIndicators] = useState({ currentBalance: 0, burnRateMensile: 0, runwayDays: 0, ccc: 0, dso: 0, dpo: 0 });
  const [expandedRows, setExpandedRows] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [fcRes, indRes] = await Promise.all([
          fetch(`http://localhost:3001/api/forecast?horizon=${horizon}`),
          fetch('http://localhost:3001/api/forecast/indicators')
        ]);
        
        const fcData = await fcRes.json();
        const indData = await indRes.json();
        
        setForecastData(fcData.forecast || []);
        setIndicators(indData);
        setExpandedRows({}); // reset esapnsioni al cambio horizon
      } catch (e) {
        console.error("Forecast fetch error", e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [horizon]);

  const toggleRow = (index) => {
    setExpandedRows(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const minBalance = Math.min(...forecastData.map(d => d.endBalance), 0);
  const isDanger = minBalance < 0;

  // Custom tooltips logic
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 shadow-md rounded-lg text-sm">
          <p className="font-bold text-charcoal mb-2">{label}</p>
          <p className="text-charcoal/70">Saldo Iniziale: <span className="font-medium">{formatCurrency(data.startBalance)}</span></p>
          <p className="text-semantic-green">Incassi: <span className="font-medium">+{formatCurrency(data.inTotal)}</span></p>
          <p className="text-semantic-red">Uscite: <span className="font-medium">-{formatCurrency(data.outTotal)}</span></p>
          <div className="mt-2 pt-2 border-t border-gray-100">
            <p className="font-bold text-olive">Saldo Finale: {formatCurrency(data.endBalance)}</p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6 lg:p-10 max-w-[1440px] mx-auto min-h-screen">
      
      {/* HEADER & HORIZON SELECTOR */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-serif text-olive">Cash Flow Forecast</h1>
          <p className="text-charcoal/60 mt-1">Simulazione della liquidità futura basata sulle scadenze.</p>
        </div>
        
        {/* Toggle Horizon */}
        <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
           {['30d', '13w', '6m', '12m'].map(h => (
               <button 
                 key={h}
                 onClick={() => setHorizon(h)}
                 className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${horizon === h ? 'bg-white text-olive shadow-sm' : 'text-charcoal/60 hover:text-charcoal'}`}
               >
                 {h === '30d' && '30 Giorni'}
                 {h === '13w' && '13 Settimane'}
                 {h === '6m' && '6 Mesi'}
                 {h === '12m' && '12 Mesi'}
               </button>
           ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        
        {/* MAIN CHART AREA (3/4) */}
        <div className="lg:col-span-3 bg-white p-6 rounded-lg shadow-sm border border-gray-100 flex flex-col min-h-[400px]">
           <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-medium text-charcoal">Evoluzione Saldo Previsto</h2>
              <div className="flex items-center gap-3">
                 <label className="text-xs text-charcoal/60">Soglia Rischio (€)</label>
                 <input 
                   type="number" 
                   value={threshold} 
                   onChange={(e)=>setThreshold(Number(e.target.value))}
                   className="border border-gray-200 rounded px-2 py-1 text-xs w-24 text-right focus:outline-none focus:border-olive" 
                 />
              </div>
           </div>

           {loading ? (
             <div className="flex-1 flex justify-center items-center"><RefreshCw size={24} className="animate-spin text-olive"/></div>
           ) : (
             <div className="flex-1 w-full h-full min-h-[300px]">
               <ResponsiveContainer width="100%" height="100%">
                 <AreaChart data={forecastData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                   <defs>
                     <linearGradient id="colorPos" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#5C6B4F" stopOpacity={0.3}/>
                       <stop offset="95%" stopColor="#5C6B4F" stopOpacity={0}/>
                     </linearGradient>
                     <linearGradient id="colorNeg" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#C0392B" stopOpacity={0.3}/>
                       <stop offset="95%" stopColor="#C0392B" stopOpacity={0}/>
                     </linearGradient>
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                   <XAxis 
                     dataKey="date" 
                     tickFormatter={(v) => v.length > 10 ? v.substring(0,10) : v.substring(5)} 
                     stroke="#9CA3AF" 
                     fontSize={11} 
                     tickMargin={10} 
                   />
                   <YAxis tickFormatter={(val) => `€ ${Math.round(val/1000)}k`} stroke="#9CA3AF" fontSize={11} />
                   <Tooltip content={<CustomTooltip />} />
                   
                   {/* Threshold line */}
                   <ReferenceLine y={threshold} stroke="#F39C12" strokeDasharray="3 3" label={{ position: 'top', value: 'Soglia Sicurezza', fill: '#F39C12', fontSize: 10 }} />
                   
                   {/* Zero line */}
                   <ReferenceLine y={0} stroke="#E5E7EB" />

                   <Area 
                     type="monotone" 
                     dataKey="endBalance" 
                     stroke="#5C6B4F" 
                     strokeWidth={2}
                     fill="url(#colorPos)"
                     isAnimationActive={false} // Evita glitch visivi sulle transizioni brusche
                     connectNulls
                   />
                 </AreaChart>
               </ResponsiveContainer>
             </div>
           )}
        </div>

        {/* INDICATORS SIDEBAR (1/4) */}
        <div className="flex flex-col gap-4">
           {/* ALERTS */}
           {isDanger && (
             <div className="bg-semantic-red/10 border border-semantic-red/20 rounded-lg p-4 flex gap-3 text-semantic-red">
                <AlertTriangle className="flex-shrink-0" size={20} />
                <div>
                   <h4 className="font-bold text-sm mb-1">Attenzione Rischio Cassa</h4>
                   <p className="text-xs opacity-90">Il forecast prevede che il saldo andrà in negativo nel periodo considerato.</p>
                </div>
             </div>
           )}

           {/* RUNWAY DURATION */}
           <div className="bg-white rounded-lg p-5 border border-gray-100 shadow-sm flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-olive mb-2">
                 <Calendar size={18} />
                 <h3 className="font-medium text-sm">Runway Stimata</h3>
              </div>
              <div className="text-3xl font-bold text-charcoal mb-1">
                 {indicators.currentBalance > 0 && indicators.burnRateMensile > 0 ? `${indicators.runwayDays} gg` : 'N/A'}
              </div>
              <p className="text-xs text-charcoal/50">autonomia prima di esaurire la cassa all'attuale ritmo di spesa</p>
           </div>

           {/* BURN RATE */}
           <div className="bg-white rounded-lg p-5 border border-gray-100 shadow-sm flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-semantic-red mb-2">
                 <Activity size={18} />
                 <h3 className="font-medium text-sm">Monthly Burn Rate</h3>
              </div>
              <div className="text-2xl font-bold text-charcoal mb-1">
                 {formatCurrency(indicators.burnRateMensile)}
              </div>
              <p className="text-xs text-charcoal/50">media uscite al mese (ultimi 90gg storici)</p>
           </div>

           {/* CCC */}
           <div className="bg-white rounded-lg p-5 border border-gray-100 shadow-sm flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-blue-500 mb-2">
                 <TrendingUp size={18} />
                 <h3 className="font-medium text-sm">Cash Conversion Cycle</h3>
              </div>
              <div className="flex items-baseline gap-2 mb-1">
                 <span className="text-2xl font-bold text-charcoal">{indicators.ccc} gg</span>
              </div>
              <p className="text-xs text-charcoal/50">Incassi (DSO {indicators.dso}) vs Pagamenti (DPO {indicators.dpo})</p>
           </div>
        </div>
      </div>

      {/* DETTAGLIO TABELLARE */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
           <h3 className="font-medium text-charcoal">Dettaglio Previsionale</h3>
           <span className="text-xs text-charcoal/50">Clicca sulle righe per espandere i dettagli di incasso/spesa</span>
        </div>
        <div className="overflow-x-auto">
           {loading ? (
             <div className="p-8 text-center text-charcoal/50">Calcolo tabelle in corso...</div>
           ) : (
             <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm border-collapse">
               <thead>
                 <tr className="bg-white border-b border-gray-100 text-charcoal/60">
                   <th className="py-3 px-4 font-medium w-1/4">Periodo</th>
                   <th className="py-3 px-4 font-medium text-right">Saldo Iniziale</th>
                   <th className="py-3 px-4 font-medium text-right text-olive">Incassi Attesi</th>
                   <th className="py-3 px-4 font-medium text-right text-semantic-red">Uscite Attese</th>
                   <th className="py-3 px-4 font-medium text-right">Saldo Finale</th>
                 </tr>
               </thead>
               <tbody>
                 {forecastData.map((item, idx) => (
                    <ExpandableRow 
                       key={idx} 
                       item={item} 
                       isExpanded={!!expandedRows[idx]} 
                       toggleExpand={() => toggleRow(idx)} 
                    />
                 ))}
                 {forecastData.length === 0 && (
                   <tr><td colSpan="5" className="py-6 text-center text-charcoal/50">Nessun dato previsionale generato.</td></tr>
                 )}
               </tbody>
             </table></div>
           )}
        </div>
      </div>

    </div>
  );
};

export default Forecast;
