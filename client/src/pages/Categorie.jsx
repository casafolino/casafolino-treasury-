import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend, LineChart, Line } from 'recharts';
import { Tag, Plus, Edit2, Trash2, X, Filter } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val || 0);

const Categorie = () => {
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  
  const [period, setPeriod] = useState('year'); // month, quarter, year
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [formData, setFormData] = useState({ name: '', type: 'Uscita', color: '#BDC3C7', rules: [] });
  
  const [trendCategory, setTrendCategory] = useState(''); // Per grafico a linee

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, anRes] = await Promise.all([
        fetch('http://localhost:3001/api/categories'),
        fetch(`http://localhost:3001/api/categories/analytics?period=${period}`)
      ]);
      const catData = await catRes.json();
      const anData = await anRes.json();
      
      // Parse rules
      const parsedCat = catData.map(c => ({
          ...c,
          rules: JSON.parse(c.rules_json || '[]')
      }));

      setCategories(parsedCat);
      setAnalytics(anData);
      
      // Set default trend category if empty
      if (!trendCategory && parsedCat.length > 0) {
          const firstOut = parsedCat.find(c => c.type === 'Uscita');
          setTrendCategory(firstOut ? firstOut.name : parsedCat[0].name);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [period]);

  const openModal = (cat = null) => {
    if (cat) {
      setEditingCat(cat);
      setFormData({ name: cat.name, type: cat.type, color: cat.color, rules: cat.rules || [] });
    } else {
      setEditingCat(null);
      setFormData({ name: '', type: 'Uscita', color: '#3498DB', rules: [{ type: 'description', value: '' }] });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCat(null);
  };

  const handleRuleChange = (index, field, value) => {
    const newRules = [...formData.rules];
    newRules[index][field] = value;
    setFormData({ ...formData, rules: newRules });
  };

  const addRule = () => {
    setFormData({ ...formData, rules: [...formData.rules, { type: 'description', value: '' }] });
  };

  const removeRule = (index) => {
    const newRules = [...formData.rules];
    newRules.splice(index, 1);
    setFormData({ ...formData, rules: newRules });
  };

  const saveCategory = async () => {
    try {
      const payload = {
        name: formData.name,
        type: formData.type,
        color: formData.color,
        rules_json: JSON.stringify(formData.rules.filter(r => r.value.trim() !== ''))
      };

      const url = editingCat ? `http://localhost:3001/api/categories/${editingCat.id}` : 'http://localhost:3001/api/categories';
      const method = editingCat ? 'PUT' : 'POST';

      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      closeModal();
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteCategory = async (id) => {
    if(!window.confirm("Sei sicuro di voler eliminare questa categoria? Le transazioni torneranno 'Non Categorizzate'.")) return;
    try {
      await fetch(`http://localhost:3001/api/categories/${id}`, { method: 'DELETE' });
      fetchData();
    } catch (e) {
      alert("Errore durante l'eliminazione");
    }
  };

  // Funzioni render custom per Recharts
  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, index, name }) => {
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * Math.PI / 180);
    const y = cy + radius * Math.sin(-midAngle * Math.PI / 180);
  
    if (percent < 0.05) return null; // Nascondi etichette per fette piccolissime
    return (
      <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight="bold">
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <div className="p-6 lg:p-10 max-w-[1440px] mx-auto min-h-screen">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-serif text-olive flex items-center gap-2">
             <Tag size={28} /> Gestione Categorie & Regole
          </h1>
          <p className="text-charcoal/60 mt-1">Configura l'imputazione automatica e analizza il breakdown del tuo cash flow.</p>
        </div>
      </div>

      {loading && !analytics ? (
          <div className="p-10 text-center text-charcoal/50">Caricamento moduli di analisi...</div>
      ) : (
      <>
        {/* SEZIONE 2: ANALYTICS (Sopra) */}
        <div className="mb-10">
           <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-medium text-charcoal">Analytics & Trends</h2>
              <select 
                 value={period} 
                 onChange={(e)=>setPeriod(e.target.value)}
                 className="bg-white border border-gray-200 text-charcoal text-sm rounded-md focus:ring-olive focus:border-olive block p-2 outline-none"
              >
                 <option value="month">Mese Corrente</option>
                 <option value="quarter">Trimestre Corrente</option>
                 <option value="year">Anno in corso</option>
              </select>
           </div>
           
           {/* Chart Grid */}
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              
              {/* Pie Uscite */}
              <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 flex flex-col h-[350px]">
                 <h3 className="text-sm font-semibold text-charcoal/70 mb-2 uppercase text-center">Spaccato Uscite ({formatCurrency(analytics?.totals.out)})</h3>
                 <div className="flex-1 w-full relative">
                    {analytics?.breakdownOut.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={analytics.breakdownOut} cx="50%" cy="50%" labelLine={false} label={renderCustomizedLabel} outerRadius={100} dataKey="amount">
                          {analytics.breakdownOut.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Pie>
                        <RTooltip formatter={(val) => formatCurrency(val)} />
                        <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: '12px' }}/>
                      </PieChart>
                    </ResponsiveContainer>
                    ) : <div className="absolute inset-0 flex items-center justify-center text-charcoal/40">Nessun dato di uscita</div>}
                 </div>
              </div>

              {/* Pie Entrate */}
              <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 flex flex-col h-[350px]">
                 <h3 className="text-sm font-semibold text-charcoal/70 mb-2 uppercase text-center">Spaccato Entrate ({formatCurrency(analytics?.totals.in)})</h3>
                 <div className="flex-1 w-full relative">
                    {analytics?.breakdownIn.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={analytics.breakdownIn} cx="50%" cy="50%" labelLine={false} label={renderCustomizedLabel} outerRadius={100} dataKey="amount">
                          {analytics.breakdownIn.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Pie>
                        <RTooltip formatter={(val) => formatCurrency(val)} />
                        <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: '12px' }}/>
                      </PieChart>
                    </ResponsiveContainer>
                    ) : <div className="absolute inset-0 flex items-center justify-center text-charcoal/40">Nessun dato di entrata</div>}
                 </div>
              </div>
              
              {/* Bar Mensili 12 mesi */}
              <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 flex flex-col h-[350px]">
                 <h3 className="text-sm font-semibold text-charcoal/70 mb-4 uppercase">Trend E/U (Ultimi 12 Mesi)</h3>
                 <div className="flex-1 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                       <BarChart data={analytics?.trendMensile || []} margin={{top: 10, right: 10, left: 0, bottom: 0}}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                          <XAxis dataKey="mese" fontSize={11} tickMargin={10} stroke="#9CA3AF" />
                          <YAxis tickFormatter={(val) => `€ ${Math.round(val/1000)}k`} fontSize={11} stroke="#9CA3AF" />
                          <RTooltip formatter={(val) => formatCurrency(val)} cursor={{fill: '#F3F4F6'}} />
                          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                          <Bar dataKey="entrata" name="Entrate" fill="#5C6B4F" radius={[4, 4, 0, 0]} maxBarSize={40} />
                          <Bar dataKey="uscita" name="Uscite" fill="#C0392B" radius={[4, 4, 0, 0]} maxBarSize={40} />
                       </BarChart>
                    </ResponsiveContainer>
                 </div>
              </div>

              {/* Line Trend Categoria */}
              <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 flex flex-col h-[350px]">
                 <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-semibold text-charcoal/70 uppercase">Trend Singola Categoria</h3>
                    <select value={trendCategory} onChange={(e)=>setTrendCategory(e.target.value)} className="border border-gray-200 text-xs rounded px-2 py-1 outline-none">
                       {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                 </div>
                 <div className="flex-1 w-full relative">
                    {analytics?.categoryTrend && analytics.categoryTrend[trendCategory] ? (
                    <ResponsiveContainer width="100%" height="100%">
                       <LineChart data={analytics.categoryTrend[trendCategory]} margin={{top: 10, right: 10, left: 0, bottom: 0}}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                          <XAxis dataKey="mese" fontSize={11} tickMargin={10} stroke="#9CA3AF" />
                          <YAxis tickFormatter={(val) => `€ ${Math.round(val/1000)}k`} fontSize={11} stroke="#9CA3AF" />
                          <RTooltip formatter={(val) => formatCurrency(val)} />
                          <Line type="monotone" dataKey="amount" name="Volume" stroke={categories.find(c=>c.name===trendCategory)?.color || '#3498DB'} strokeWidth={3} dot={{r: 4}} activeDot={{r: 6}} />
                       </LineChart>
                    </ResponsiveContainer>
                    ) : <div className="absolute inset-0 flex items-center justify-center text-charcoal/40 text-sm">Nessun trend storico per questa categoria</div>}
                 </div>
              </div>

           </div>
           
           {/* Tabella Riepilogativa Analisi Periodo */}
           <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
             <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                <h3 className="font-medium text-charcoal">Riepilogo {period === 'month' ? 'Mese' : period === 'quarter' ? 'Trimestre' : 'Anno'} Attuale</h3>
             </div>
             <div className="overflow-x-auto">
               <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                 <thead>
                   <tr className="bg-white border-b border-gray-100 text-charcoal/60">
                     <th className="py-3 px-4 font-medium">Categoria</th>
                     <th className="py-3 px-4 font-medium">Tipo</th>
                     <th className="py-3 px-4 font-medium text-right">Totale Periodo</th>
                   </tr>
                 </thead>
                 <tbody>
                   {[...(analytics?.breakdownIn || []), ...(analytics?.breakdownOut || [])]
                     .sort((a,b)=>b.amount - a.amount)
                     .map((cat, idx) => (
                     <tr key={idx} className="border-b border-gray-50 hover:bg-gray-50/50">
                       <td className="py-3 px-4 flex items-center gap-2">
                         <span className="w-3 h-3 rounded-full inline-block" style={{backgroundColor: cat.color}}></span>
                         {cat.name}
                       </td>
                       <td className="py-3 px-4">
                          <span className={`px-2 py-1 bg-gray-100 rounded text-xs ${cat.type==='Entrata' ? 'text-semantic-green' : 'text-semantic-red'}`}>{cat.type}</span>
                       </td>
                       <td className="py-3 px-4 text-right font-medium text-charcoal">
                         {formatCurrency(cat.amount)}
                       </td>
                     </tr>
                   ))}
                   {(!analytics?.breakdownIn?.length && !analytics?.breakdownOut?.length) && (
                     <tr><td colSpan="3" className="py-6 text-center text-charcoal/50">Nessun movimento nel periodo selezionato.</td></tr>
                   )}
                 </tbody>
               </table></div>
             </div>
           </div>

        </div>

        {/* SEZIONE 1: TABELLA GESTIONE REGOLE E CATEGORIE (Sotto) */}
        <div>
           <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-medium text-charcoal flex items-center gap-2"><Filter size={20}/> Tabelle Riclassificazione</h2>
              <button 
                onClick={() => openModal()}
                className="bg-olive hover:bg-olive-dark text-white px-4 py-2 rounded-md font-medium transition-colors flex items-center gap-2 text-sm shadow-sm"
              >
                <Plus size={18} /> Nuova Categoria
              </button>
           </div>
           
           <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
             <div className="overflow-x-auto">
               <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                 <thead>
                   <tr className="bg-gray-50 border-b border-gray-200 text-charcoal/70">
                     <th className="py-3 px-4 font-medium">Colore & Nome</th>
                     <th className="py-3 px-4 font-medium">Flusso</th>
                     <th className="py-3 px-4 font-medium">Regole Mapping Auto</th>
                     <th className="py-3 px-4 font-medium text-right">Azioni</th>
                   </tr>
                 </thead>
                 <tbody>
                   {categories.map((cat) => (
                     <tr key={cat.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                       <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                             <div className="w-4 h-4 rounded shadow-sm border border-black/10" style={{backgroundColor: cat.color}}></div>
                             <span className="font-medium text-charcoal">{cat.name}</span>
                          </div>
                       </td>
                       <td className="py-3 px-4">
                          {cat.type === 'Entrata' ? (
                             <span className="text-semantic-green text-xs border border-semantic-green/20 bg-semantic-green/5 px-2 py-1 rounded">Ingresso (Cash In)</span>
                          ) : (
                             <span className="text-semantic-red text-xs border border-semantic-red/20 bg-semantic-red/5 px-2 py-1 rounded">Uscita (Cash Out)</span>
                          )}
                       </td>
                       <td className="py-3 px-4">
                          {cat.rules.length > 0 ? (
                             <div className="flex flex-wrap gap-1">
                                {cat.rules.map((r, i) => (
                                   <span key={i} className="text-[10px] bg-gray-100 text-charcoal/70 px-2 py-1 rounded border border-gray-200">
                                      {r.type === 'account' ? 'Conto:' : r.type === 'partner' ? 'Partner:' : 'Descr:'} <b>{r.value}</b>
                                   </span>
                                ))}
                             </div>
                          ) : (
                             <span className="text-xs text-charcoal/40 italic">Assegnazione manuale</span>
                          )}
                       </td>
                       <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-2">
                             <button onClick={() => openModal(cat)} className="text-charcoal/50 hover:text-blue-600 p-1"><Edit2 size={16} /></button>
                             {cat.name !== 'Non Categorizzato' && (
                                <button onClick={() => deleteCategory(cat.id)} className="text-charcoal/50 hover:text-semantic-red p-1"><Trash2 size={16} /></button>
                             )}
                          </div>
                       </td>
                     </tr>
                   ))}
                 </tbody>
               </table></div>
             </div>
           </div>
        </div>
      </>
      )}

      {/* MODAL AGGIUNGI/MODIFICA CATEGORIA */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-gray-50/50">
               <h3 className="font-serif text-xl text-olive">{editingCat ? 'Modifica Categoria' : 'Nuova Categoria'}</h3>
               <button onClick={closeModal} className="text-charcoal/50 hover:text-charcoal"><X size={24} /></button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                 <div>
                    <label className="block text-sm font-medium text-charcoal/70 mb-1">Nome Categoria *</label>
                    <input type="text" value={formData.name} onChange={(e)=>setFormData({...formData, name: e.target.value})} className="w-full border border-gray-300 rounded-md p-2 focus:ring-olive focus:border-olive outline-none" placeholder="es. Tasse/Contributi" />
                 </div>
                 <div className="flex gap-4">
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-charcoal/70 mb-1">Flusso</label>
                        <select value={formData.type} onChange={(e)=>setFormData({...formData, type: e.target.value})} className="w-full border border-gray-300 rounded-md p-2 focus:ring-olive outline-none">
                            <option value="Uscita">Uscita (Cash Out)</option>
                            <option value="Entrata">Entrata (Cash In)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-charcoal/70 mb-1">Colore Grafico</label>
                        <input type="color" value={formData.color} onChange={(e)=>setFormData({...formData, color: e.target.value})} className="h-[42px] w-[50px] cursor-pointer rounded border border-gray-300 p-1" />
                    </div>
                 </div>
               </div>

               <div className="border-t border-gray-100 pt-6">
                 <div className="flex justify-between items-center mb-4">
                    <h4 className="font-medium text-charcoal">Regole Assegnazione Automatica</h4>
                    <button onClick={addRule} className="text-xs text-olive font-medium border border-olive/30 px-2 py-1 rounded hover:bg-olive/5 flex items-center gap-1"><Plus size={14}/> Aggiungi Regola</button>
                 </div>
                 
                 {formData.rules.length === 0 && <p className="text-sm text-charcoal/50 italic mb-4">Nessuna regola. Le transazioni andranno assegnate manualmente.</p>}
                 
                 <div className="space-y-3">
                   {formData.rules.map((rule, idx) => (
                     <div key={idx} className="flex gap-2 items-center bg-gray-50 p-2 rounded border border-gray-200">
                        <span className="text-sm text-charcoal/50 w-8 text-center font-bold">SE</span>
                        <select value={rule.type} onChange={(e)=>handleRuleChange(idx, 'type', e.target.value)} className="text-sm border border-gray-300 rounded p-1.5 outline-none">
                           <option value="description">Descrizione/Causale contiene</option>
                           <option value="partner">Nome Cliente/Fornitore contiene</option>
                           <option value="account">Conto Contabile (Num.) contiene</option>
                        </select>
                        <span className="text-xs mx-1 text-charcoal/70">-&gt;</span>
                        <input type="text" value={rule.value} onChange={(e)=>handleRuleChange(idx, 'value', e.target.value)} placeholder="Scrivi il testo da matchare..." className="flex-1 border border-gray-300 rounded p-1.5 text-sm outline-none w-full" />
                        <button onClick={()=>removeRule(idx)} className="text-semantic-red p-1"><Trash2 size={16}/></button>
                     </div>
                   ))}
                 </div>
                 <p className="text-xs text-charcoal/50 mt-3">* Le regole lavorano in condizione OR. Se una fattura o pagamento matcha una delle regole, verrà assegnata a questa categoria.</p>
               </div>
            </div>
            
            <div className="p-5 border-t border-gray-100 bg-white flex justify-end gap-3">
               <button onClick={closeModal} className="px-4 py-2 border border-gray-300 text-charcoal rounded hover:bg-gray-50">Annulla</button>
               <button onClick={saveCategory} disabled={!formData.name} className="px-4 py-2 bg-olive hover:bg-olive-dark text-white rounded disabled:opacity-50">Salva Categoria</button>
            </div>
          </div>
        </div>
      )}
      
    </div>
  );
};

export default Categorie;
