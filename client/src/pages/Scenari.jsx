import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { GitBranch, Plus, Trash2, Edit2, Copy, Save, AlertCircle } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val || 0);

const Scenari = () => {
  const [scenarios, setScenarios] = useState([]);
  const [activeScenarioId, setActiveScenarioId] = useState(null); // Quello aperto nell'editor
  const [selectedForChart, setSelectedForChart] = useState([]); // Array ID da mostrare nel grafico (max 3)
  
  const [forecastsCache, setForecastsCache] = useState({}); // id -> data
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Editor State
  const [editingName, setEditingName] = useState('');
  const [modifications, setModifications] = useState([]);

  // Refs for forms dropdown data
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const fetchScenarios = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/scenarios');
      const data = await res.json();
      setScenarios(data);
      
      const baseId = data.find(s => s.is_base)?.id;
      if (baseId && activeScenarioId === null) {
          setActiveScenarioId(baseId);
          setSelectedForChart([baseId]);
      }
      
      // Load partners for dropdowns (simplified mock from invoices/payments endpoints usually, here we hardcode a basic fetch or let user type name)
      // Per semplicità permettiamo di digitare il nome o facciamo una fetch dei top
      
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchScenarios();
  }, []);

  // Fetch forecast for a specific scenario
  const fetchForecast = async (id) => {
    try {
      const res = await fetch(`http://localhost:3001/api/scenarios/${id}/forecast?horizon=90d`);
      const payload = await res.json();
      setForecastsCache(prev => ({...prev, [id]: payload.data}));
      return payload.data;
    } catch (e) { console.error(e); return []; }
  };

  // Aggiorna Line chart quando cambia la selezione
  useEffect(() => {
    const buildChartData = async () => {
      setLoading(true);
      const mergedDataMap = {};
      
      for (const sId of selectedForChart) {
          let fData = forecastsCache[sId];
          if (!fData) {
              fData = await fetchForecast(sId);
          }
          
          fData.forEach(day => {
              if(!mergedDataMap[day.date]) mergedDataMap[day.date] = { date: day.date };
              mergedDataMap[day.date][`val_${sId}`] = day.endBalance;
          });
      }
      
      setChartData(Object.values(mergedDataMap).sort((a,b) => a.date.localeCompare(b.date)));
      setLoading(false);
    };
    buildChartData();
  }, [selectedForChart, forecastsCache]);

  // Seleziona un scenario nell'editor
  useEffect(() => {
     if (activeScenarioId) {
         const sc = scenarios.find(s => s.id === activeScenarioId);
         if (sc) {
             setEditingName(sc.name);
             setModifications(JSON.parse(sc.modifications_json || '[]'));
         }
     }
  }, [activeScenarioId, scenarios]);

  // Azioni Scenario (CRUD)
  const createScenario = async () => {
      try {
          const res = await fetch('http://localhost:3001/api/scenarios', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: 'Nuovo Scenario', is_base: 0, modifications_json: '[]' })
          });
          const newScen = await res.json();
          fetchScenarios();
          setActiveScenarioId(newScen.id);
          if (selectedForChart.length < 3) setSelectedForChart([...selectedForChart, newScen.id]);
      } catch (e) { console.error(e); }
  };

  const duplicateScenario = async (scen) => {
      try {
          const res = await fetch('http://localhost:3001/api/scenarios', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: scen.name + ' (Copia)', is_base: 0, modifications_json: scen.modifications_json })
          });
          const newScen = await res.json();
          fetchScenarios();
      } catch(e) { console.error(e); }
  };

  const deleteScenario = async (id) => {
      if(!window.confirm("Sicuro di eliminare?")) return;
      try {
          await fetch(`http://localhost:3001/api/scenarios/${id}`, { method: 'DELETE' });
          if(activeScenarioId === id) setActiveScenarioId(scenarios.find(s=>s.is_base).id);
          setSelectedForChart(selectedForChart.filter(sId => sId !== id));
          
          // delete from cache
          const newCache = {...forecastsCache};
          delete newCache[id];
          setForecastsCache(newCache);
          
          fetchScenarios();
      } catch (e) { console.error(e); }
  };

  const saveScenario = async () => {
      try {
          await fetch(`http://localhost:3001/api/scenarios/${activeScenarioId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: editingName, modifications_json: JSON.stringify(modifications) })
          });
          
          // Invalidate cache per rinfrescare il grafico se era selezionato
          const newCache = {...forecastsCache};
          delete newCache[activeScenarioId];
          setForecastsCache(newCache);
          
          fetchScenarios();
          alert('Scenario salvato!');
      } catch (e) { console.error(e); }
  };

  const toggleChartSelection = (id) => {
      if (selectedForChart.includes(id)) {
          setSelectedForChart(selectedForChart.filter(sId => sId !== id));
      } else {
          if (selectedForChart.length >= 3) {
              alert("Puoi confrontare massimo 3 scenari.");
          } else {
              setSelectedForChart([...selectedForChart, id]);
          }
      }
  };

  // Editor Azioni
  const addModification = (type) => {
      const newMod = { type, id: Math.random().toString() };
      if(type==='delay_customer' || type==='delay_supplier') { newMod.partner_name = ''; newMod.days = 30; }
      if(type==='variance_revenue') { newMod.percent = -20; newMod.start_date = ''; newMod.end_date = ''; }
      if(type==='add_recurring') { newMod.name = 'Nuovo Costo'; newMod.amount = 1000; newMod.frequency = 'monthly'; }
      if(type==='one_time_investment') { newMod.amount = 50000; newMod.date = new Date().toISOString().split('T')[0]; newMod.description = 'Macchinario'; }
      if(type==='stress_inflows') { newMod.percent_customers = 50; newMod.delay_days = 30; }
      
      setModifications([...modifications, newMod]);
  };
  
  const updateModification = (mId, field, value) => {
      setModifications(modifications.map(m => m.id === mId ? { ...m, [field]: value } : m));
  };
  
  const removeModification = (mId) => {
      setModifications(modifications.filter(m => m.id !== mId));
  };

  const activeScenario = scenarios.find(s => s.id === activeScenarioId);
  const colors = ['#2980B9', '#E67E22', '#27AE60']; // Base blu, A arancio, B verde

  return (
    <div className="flex h-screen overflow-hidden bg-beige">
      {/* SIDEBAR SCENARI */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full flex-shrink-0">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h2 className="font-medium text-olive flex items-center gap-2">
             <GitBranch size={20} /> Lista Scenari
          </h2>
          <button onClick={createScenario} className="p-1.5 bg-olive text-white rounded hover:bg-olive-dark shadow-sm tooltip" title="Crea Simulazione"><Plus size={16}/></button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {scenarios.map((scen, idx) => (
                <div key={scen.id} className={`p-3 border rounded-lg cursor-pointer transition-colors ${activeScenarioId === scen.id ? 'border-olive bg-olive/5 shadow-sm' : 'border-gray-200 hover:border-gray-300 bg-white'}`} onClick={() => setActiveScenarioId(scen.id)}>
                    <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2 flex-1">
                            <input type="checkbox" checked={selectedForChart.includes(scen.id)} onChange={() => toggleChartSelection(scen.id)} onClick={e => e.stopPropagation()} className="cursor-pointer text-olive focus:ring-olive rounded" />
                            <span className="font-medium text-sm text-charcoal truncate">{scen.name}</span>
                        </div>
                    </div>
                    
                    <div className="flex justify-between items-center text-xs text-charcoal/50">
                        <span>{scen.is_base ? 'Dati Reali (Sorgente)' : `${JSON.parse(scen.modifications_json||'[]').length} modifiche`}</span>
                        
                        {!scen.is_base && (
                        <div className="flex gap-1" onClick={e=>e.stopPropagation()}>
                           <button onClick={()=>duplicateScenario(scen)} className="p-1 hover:text-charcoal"><Copy size={14}/></button>
                           <button onClick={()=>deleteScenario(scen.id)} className="p-1 hover:text-semantic-red"><Trash2 size={14}/></button>
                        </div>
                        )}
                    </div>
                </div>
            ))}
            <p className="text-xs text-charcoal/40 text-center mt-4">Usa la checkbox per sovrapporre gli scenari nel grafico (max 3).</p>
        </div>
      </div>

      {/* RIGHT MAIN PANEL */}
      <div className="flex-1 flex flex-col overflow-y-auto w-full p-6 lg:p-8">
        
        <div className="flex justify-between items-center mb-6">
           <div>
              <h1 className="text-3xl font-serif text-olive">Confronto Scenari (What-If)</h1>
              <p className="text-charcoal/60 mt-1">Stress test di liquidità: altera ricavi e costi per misurare le tolleranze di cassa.</p>
           </div>
        </div>

        {/* GRAFICO COMPARATIVO */}
        <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 mb-6 flex flex-col h-[400px]">
           <h3 className="font-medium text-charcoal mb-4">Proiezione Saldo Casse (90 Giorni)</h3>
           <div className="flex-1 w-full relative">
              {loading ? (
                  <div className="absolute inset-0 flex items-center justify-center text-charcoal/50">Elaborazione Simulazioni in corso...</div>
              ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{top:10, right:30, left:20, bottom:0}}>
                       <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB"/>
                       <XAxis dataKey="date" fontSize={11} stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} tickFormatter={(v)=>v.substring(5,10)}/>
                       <YAxis tickFormatter={(val) => `${Math.round(val/1000)}k`} fontSize={11} stroke="#9CA3AF" />
                       <RTooltip formatter={(val, name) => [formatCurrency(val), scenarios.find(s=>s.id===name.replace('val_',''))?.name || name]} labelStyle={{color: '#34495E'}}/>
                       <Legend verticalAlign="top" height={36} formatter={(value) => scenarios.find(s=>s.id===value.replace('val_',''))?.name || value}/>
                       <ReferenceLine y={0} stroke="#C0392B" strokeDasharray="3 3"/>
                       
                       {selectedForChart.map((sId, i) => (
                           <Line 
                             key={sId} 
                             type="monotone" 
                             dataKey={`val_${sId}`} 
                             name={`val_${sId}`} 
                             stroke={colors[i]} 
                             strokeWidth={scenarios.find(s=>s.id===sId)?.is_base ? 3 : 2} 
                             strokeDasharray={scenarios.find(s=>s.id===sId)?.is_base ? undefined : "5 5"}
                             dot={false}
                           />
                       ))}
                    </LineChart>
                  </ResponsiveContainer>
              )}
           </div>
        </div>

        {/* EDITOR PANNELLO SCENARIO ATTIVO */}
        {activeScenario && !activeScenario.is_base && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100">
                   <div className="flex items-center gap-3 w-1/2">
                       <span className="text-charcoal/50 font-medium whitespace-nowrap">Nome Scenario:</span>
                       <input type="text" value={editingName} onChange={(e)=>setEditingName(e.target.value)} className="w-full border border-gray-300 rounded px-3 py-1.5 focus:border-olive focus:ring-1 focus:ring-olive outline-none font-medium" />
                   </div>
                   <button onClick={saveScenario} className="bg-olive hover:bg-olive-dark text-white px-4 py-2 rounded flex items-center gap-2 font-medium shadow-sm transition-colors text-sm"><Save size={16}/> Salva Modifiche</button>
                </div>
                
                <div className="flex items-center gap-3 mb-4">
                   <h3 className="font-medium text-charcoal flex-1">Variabili di Stress & Modifiche ({modifications.length})</h3>
                   
                   <div className="relative group">
                       <button className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-charcoal text-sm px-3 py-1.5 rounded flex items-center gap-2"><Plus size={16}/> Aggiungi Variabile</button>
                       {/* Dropdown menu */}
                       <div className="absolute right-0 mt-1 w-64 bg-white border border-gray-200 shadow-xl rounded-md hidden group-hover:block z-10 py-1">
                           <button onClick={()=>addModification('variance_revenue')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Variazione Fatturato Entrante</button>
                           <button onClick={()=>addModification('delay_customer')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Ritardo Singolo Cliente</button>
                           <button onClick={()=>addModification('stress_inflows')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Stress Test Entrate (Ritardo Macro)</button>
                           <hr className="my-1 border-gray-100"/>
                           <button onClick={()=>addModification('delay_supplier')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Posticipo Pagamento Fornitore</button>
                           <button onClick={()=>addModification('add_recurring')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Nuovo Costo Ricorrente</button>
                           <button onClick={()=>addModification('one_time_investment')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50">Investimento / Spesa Una Tantum</button>
                       </div>
                   </div>
                </div>

                {modifications.length === 0 ? (
                    <div className="text-center py-8 text-charcoal/40 bg-gray-50 rounded border border-dashed border-gray-200">
                        Nessuna modifica applicata. Aggiungi variabili da testare dal menu in alto a destra per simulare scenari What-If.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {modifications.map((mod, i) => (
                            <div key={mod.id} className="border border-gray-200 rounded p-4 relative bg-gray-50/50">
                                <button onClick={()=>removeModification(mod.id)} className="absolute top-2 right-2 text-charcoal/40 hover:text-semantic-red"><Trash2 size={16}/></button>
                                
                                {mod.type === 'variance_revenue' && (
                                    <>
                                       <span className="text-xs font-bold text-olive uppercase bg-olive/10 px-2 py-0.5 rounded">Variazione Fatturato Entrante</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm w-20">Variazione %</span>
                                           <input type="number" value={mod.percent} onChange={(e)=>updateModification(mod.id, 'percent', e.target.value)} className="w-20 border rounded p-1 text-sm text-center"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">Da data</span>
                                           <input type="date" value={mod.start_date} onChange={(e)=>updateModification(mod.id, 'start_date', e.target.value)} className="w-full border rounded p-1 text-sm text-charcoal/70"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">A data</span>
                                           <input type="date" value={mod.end_date} onChange={(e)=>updateModification(mod.id, 'end_date', e.target.value)} className="w-full border rounded p-1 text-sm text-charcoal/70"/>
                                       </div>
                                    </>
                                )}
                                
                                {mod.type === 'delay_customer' && (
                                    <>
                                       <span className="text-xs font-bold text-olive uppercase bg-olive/10 px-2 py-0.5 rounded">Ritardo Cliente Specifico</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm w-20">Cliente</span>
                                           <input type="text" placeholder="Nome rag. soc. (parziale)" value={mod.partner_name} onChange={(e)=>updateModification(mod.id, 'partner_name', e.target.value)} className="w-full border rounded p-1 text-sm"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">+ Giorni</span>
                                           <input type="number" value={mod.days} onChange={(e)=>updateModification(mod.id, 'days', e.target.value)} className="w-20 border rounded p-1 text-sm text-center"/>
                                       </div>
                                       <p className="text-[10px] text-charcoal/50 mt-2 italic">Aggiunge gg di ritardo alle fatture di questo cliente.</p>
                                    </>
                                )}

                                {mod.type === 'stress_inflows' && (
                                    <>
                                       <span className="text-xs font-bold text-semantic-red uppercase bg-semantic-red/10 px-2 py-0.5 rounded">Stress Test Macro-Ritardi</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm text-charcoal/80">Affigge un ritardo di </span>
                                           <input type="number" value={mod.delay_days} onChange={(e)=>updateModification(mod.id, 'delay_days', e.target.value)} className="w-16 border rounded p-1 text-sm text-center"/>
                                           <span className="text-sm text-charcoal/80">giorni sul </span>
                                           <input type="number" value={mod.percent_customers} onChange={(e)=>updateModification(mod.id, 'percent_customers', e.target.value)} className="w-16 border rounded p-1 text-sm text-center"/>
                                           <span className="text-sm text-charcoal/80">% totale dello scadenziario.</span>
                                       </div>
                                       <div className="flex items-center gap-2 text-[10px] text-charcoal/50 mt-3 bg-white p-2 border border-yellow-200 rounded text-yellow-800">
                                            <AlertCircle size={14}/> <span>Simula crisi sistemiche in cui metà parco clienti salta le date di default.</span>
                                       </div>
                                    </>
                                )}

                                {mod.type === 'add_recurring' && (
                                    <>
                                       <span className="text-xs font-bold text-semantic-red uppercase bg-semantic-red/10 px-2 py-0.5 rounded">Nuovo Costo Ricorrente</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm w-20">Descrizione</span>
                                           <input type="text" value={mod.name} onChange={(e)=>updateModification(mod.id, 'name', e.target.value)} className="w-full border rounded p-1 text-sm"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">Importo €</span>
                                           <input type="number" value={mod.amount} onChange={(e)=>updateModification(mod.id, 'amount', e.target.value)} className="w-32 border rounded p-1 text-sm text-center"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">Freq.</span>
                                           <select value={mod.frequency} onChange={(e)=>updateModification(mod.id, 'frequency', e.target.value)} className="w-32 border rounded p-1 text-sm outline-none">
                                               <option value="monthly">Mensile</option>
                                               <option value="yearly">Annuale</option>
                                               <option value="weekly">Settimanale</option>
                                           </select>
                                       </div>
                                    </>
                                )}

                                {mod.type === 'delay_supplier' && (
                                    <>
                                       <span className="text-xs font-bold text-olive uppercase bg-olive/10 px-2 py-0.5 rounded">Posticipo Fornitore</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm w-20">Fornitore</span>
                                           <input type="text" placeholder="Nome rag. soc. (parziale)" value={mod.partner_name} onChange={(e)=>updateModification(mod.id, 'partner_name', e.target.value)} className="w-full border rounded p-1 text-sm"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">+ Giorni</span>
                                           <input type="number" value={mod.days} onChange={(e)=>updateModification(mod.id, 'days', e.target.value)} className="w-20 border rounded p-1 text-sm text-center"/>
                                       </div>
                                        <p className="text-[10px] text-charcoal/50 mt-2 italic">Sposta le uscite mitigate alleviando la cassa temporaneamente.</p>
                                    </>
                                )}

                                {mod.type === 'one_time_investment' && (
                                    <>
                                       <span className="text-xs font-bold text-semantic-red uppercase bg-semantic-red/10 px-2 py-0.5 rounded">Uscita Una Tantum</span>
                                       <div className="mt-3 flex gap-2 items-center">
                                           <span className="text-sm w-20">Data prev.</span>
                                           <input type="date" value={mod.date} onChange={(e)=>updateModification(mod.id, 'date', e.target.value)} className="w-full border rounded p-1 text-sm"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">Importo €</span>
                                           <input type="number" value={mod.amount} onChange={(e)=>updateModification(mod.id, 'amount', e.target.value)} className="w-32 border rounded p-1 text-sm text-center"/>
                                       </div>
                                       <div className="mt-2 flex gap-2 items-center">
                                           <span className="text-sm w-20">Nota</span>
                                           <input type="text" value={mod.description} onChange={(e)=>updateModification(mod.id, 'description', e.target.value)} className="w-full border rounded p-1 text-sm"/>
                                       </div>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        )}

        {/* TABELLA CONFRONTO */}
        {chartData.length > 0 && selectedForChart.length > 1 && (
            <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 flex flex-col mt-6 mb-6">
                <h3 className="font-medium text-charcoal mb-4">Confronto Saldo per Mese (Fine Mese)</h3>
                <div className="overflow-x-auto">
                    <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-gray-200 text-charcoal/70 bg-gray-50">
                                <th className="py-2 px-3 font-medium">Fine Mese</th>
                                {selectedForChart.map(sId => (
                                    <th key={sId} className="py-2 px-3 font-medium text-right">{scenarios.find(s=>s.id===sId)?.name || 'Scenario'}</th>
                                ))}
                                {selectedForChart.filter(sId => !scenarios.find(s=>s.id===sId)?.is_base).map(sId => (
                                    <th key={`delta-${sId}`} className="py-2 px-3 font-medium text-right text-olive">Delta: {scenarios.find(s=>s.id===sId)?.name} vs Base</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {/* Compute End of Month balances */}
                            {(() => {
                                const endOfMonths = {};
                                chartData.forEach(day => {
                                    const monthKey = day.date.substring(0, 7); // YYYY-MM
                                    endOfMonths[monthKey] = day; // Will overwrite with the latest day of that month
                                });
                                
                                const baseId = scenarios.find(s=>s.is_base)?.id;

                                return Object.values(endOfMonths).map((row, idx) => (
                                    <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50/50">
                                        <td className="py-2 px-3 font-medium">{row.date}</td>
                                        {selectedForChart.map(sId => (
                                            <td key={sId} className="py-2 px-3 text-right">{formatCurrency(row[`val_${sId}`])}</td>
                                        ))}
                                        {selectedForChart.filter(sId => sId !== baseId).map(sId => {
                                            const delta = (row[`val_${sId}`] || 0) - (row[`val_${baseId}`] || 0);
                                            return (
                                                <td key={`delta-${sId}`} className={`py-2 px-3 text-right font-medium ${delta >= 0 ? 'text-semantic-green' : 'text-semantic-red'}`}>
                                                    {delta > 0 ? '+' : ''}{formatCurrency(delta)}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ));
                            })()}
                        </tbody>
                    </table></div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};

export default Scenari;
