import React, { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Wallet, ArrowDownCircle, ArrowUpCircle, TrendingUp, RefreshCw, AlertCircle, Calendar } from 'lucide-react';

// Formattazione valuta italiana come da specifiche
const formatCurrency = (value) => {
  if (value === null || value === undefined) return '0,00 €';
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
};

// Formattazione date
const formatDate = (isoString) => {
  if (!isoString) return '-';
  const d = new Date(isoString);
  return d.toLocaleDateString('it-IT');
};

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [emptyState, setEmptyState] = useState(false);
  const [kpis, setKpis] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [receivables, setReceivables] = useState([]);
  const [payables, setPayables] = useState([]);
  const [lastSync, setLastSync] = useState(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch Status (per l'ultimo sync date)
      const statusRes = await fetch('http://localhost:3001/api/sync/status');
      const statusData = await statusRes.json();
      setLastSync(statusData.lastSyncDate ? new Date(statusData.lastSyncDate + 'Z') : null);

      // Fetch KPIs
      const kpiRes = await fetch('http://localhost:3001/api/dashboard/kpi');
      const kpiData = await kpiRes.json();
      
      if (kpiData.empty) {
        setEmptyState(true);
        setLoading(false);
        return;
      }
      setEmptyState(false);
      setKpis(kpiData.kpis);

      // Fetch Chart Data
      const chartRes = await fetch('http://localhost:3001/api/dashboard/cashflow-chart');
      const chartPayload = await chartRes.json();
      setChartData(chartPayload.data || []);

      // Fetch Top Invoices
      const recRes = await fetch('http://localhost:3001/api/dashboard/top-receivables');
      const recData = await recRes.json();
      setReceivables(recData.data || []);

      const payRes = await fetch('http://localhost:3001/api/dashboard/top-payables');
      const payData = await payRes.json();
      setPayables(payData.data || []);

    } catch (error) {
      console.error("Errore di rete al caricamento dashboard", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 300000); // refresh ogni 5 minuti
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="p-8 h-full flex items-center justify-center">
        <div className="flex flex-col items-center text-olive">
          <RefreshCw size={32} className="animate-spin mb-4" />
          <p className="font-serif text-lg">Caricamento tesoreria in corso...</p>
        </div>
      </div>
    );
  }

  // EMPTY STATE ELEGANTE
  if (emptyState) {
    return (
      <div className="p-8 h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center">
        <div className="w-24 h-24 bg-olive/10 rounded-full flex items-center justify-center mb-6">
          <AlertCircle size={40} className="text-olive" />
        </div>
        <h1 className="text-3xl font-serif text-charcoal mb-4">Benvenuto in CasaFolino Treasury</h1>
        <p className="text-charcoal/70 mb-8 leading-relaxed">
          Nessun dato disponibile nel database locale. Per visualizzare le metriche finanziarie, 
          devi prima configurare la connessione al tuo ERP Odoo ed avviare la sincronizzazione iniziale.
        </p>
        <Link 
          to="/impostazioni" 
          className="bg-olive hover:bg-[#4b5941] text-white px-6 py-3 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2"
        >
          Vai alle Impostazioni Odoo <TrendingUp size={18} />
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto flex flex-col min-h-screen">
      
      {/* HEADER */}
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-serif text-olive">Dashboard Tesoreria</h1>
          <p className="text-charcoal/60 mt-1">Panoramica completa e previsionale a 30 giorni.</p>
        </div>
        <button 
          onClick={fetchDashboardData}
          className="text-sm border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 px-3 py-1.5 rounded transition shadow-sm text-charcoal/80"
        >
          <RefreshCw size={14} /> Aggiorna
        </button>
      </div>

      {/* RIGA 1: KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* KPI: Saldo Cassa */}
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-charcoal/70">Saldo Cassa (Netto)</h3>
            <div className={`p-2 rounded ${kpis?.saldoCassa >= 0 ? 'bg-semantic-green/10 text-semantic-green' : 'bg-semantic-red/10 text-semantic-red'}`}>
              <Wallet size={18} />
            </div>
          </div>
          <div className={`text-2xl font-bold ${kpis?.saldoCassa >= 0 ? 'text-charcoal' : 'text-semantic-red'}`}>
            {formatCurrency(kpis?.saldoCassa)}
          </div>
        </div>

        {/* KPI: Da Incassare */}
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-charcoal/70">Da Incassare (Crediti)</h3>
            <div className="p-2 bg-olive/10 text-olive rounded">
              <ArrowDownCircle size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal">
            {formatCurrency(kpis?.daIncassare)}
          </div>
        </div>

        {/* KPI: Da Pagare */}
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-charcoal/70">Da Pagare (Debiti)</h3>
            <div className="p-2 bg-semantic-red/10 text-semantic-red rounded">
              <ArrowUpCircle size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal">
            {formatCurrency(kpis?.daPagare)}
          </div>
        </div>

        {/* KPI: Cash Flow 30gg */}
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-charcoal/70">Cash Flow (Prox 30gg)</h3>
            <div className={`p-2 rounded ${kpis?.cashFlow30gg >= 0 ? 'bg-semantic-green/10 text-semantic-green' : 'bg-semantic-red/10 text-semantic-red'}`}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div className={`text-2xl font-bold ${kpis?.cashFlow30gg >= 0 ? 'text-semantic-green' : 'text-semantic-red'}`}>
            {kpis?.cashFlow30gg > 0 ? '+' : ''}{formatCurrency(kpis?.cashFlow30gg)}
          </div>
        </div>
      </div>

      {/* RIGA 2: RECHARTS CASHFLOW */}
      <div className="bg-white rounded p-6 shadow-sm border border-gray-100 mb-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-medium text-charcoal">Flusso di Cassa: Storico e Previsionale</h2>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-blue-500"></div> <span className="text-charcoal/70">Storico Appurato</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-olive opacity-80"></div> <span className="text-charcoal/70">Previsionale (Scadenze)</span></div>
          </div>
        </div>
        
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorStorico" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorPrevInfo" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#5C6B4F" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#5C6B4F" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorPrevWarn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#C0392B" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#C0392B" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis 
                dataKey="date" 
                tickFormatter={(val) => formatDate(val).substring(0,5)} 
                stroke="#9CA3AF" 
                fontSize={12} 
                tickMargin={10} 
              />
              <YAxis 
                stroke="#9CA3AF" 
                fontSize={12} 
                tickFormatter={(val) => `€ ${val/1000}k`}
              />
              <Tooltip 
                formatter={(value, name) => [formatCurrency(value), name === 'storico' ? 'Netto Storico' : 'Esposizione Prevista']}
                labelFormatter={(label) => formatDate(label)}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              />
              <ReferenceLine y={0} stroke="#9CA3AF" />
              <ReferenceLine x={new Date().toISOString().split('T')[0]} stroke="#C0392B" strokeDasharray="3 3" label={{ position: 'top', value: 'Oggi', fill: '#C0392B', fontSize: 12, offset: 10 }} />
              
              <Area type="monotone" dataKey="storico" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorStorico)" connectNulls />
              <Area type="monotone" dataKey="previsionale" stroke="#5C6B4F" strokeWidth={2} strokeDasharray="5 5" fillOpacity={1} fill="url(#colorPrevInfo)" connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* RIGA 3: TABLES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 flex-1">
        
        {/* TOP INCASSI */}
        <div className="bg-white rounded p-6 shadow-sm border border-gray-100 flex flex-col">
          <h2 className="text-lg font-medium text-charcoal mb-4 flex items-center gap-2">
            <ArrowDownCircle size={20} className="text-olive" /> Top 5 Crediti da Incassare
          </h2>
          <div className="overflow-x-auto">
            <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-charcoal/60">
                  <th className="pb-3 font-medium">Cliente</th>
                  <th className="pb-3 font-medium text-right">Importo</th>
                  <th className="pb-3 font-medium text-right">Scadenza</th>
                  <th className="pb-3 font-medium text-center">Stato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {receivables.map(inv => (
                  <tr key={inv.id} className="hover:bg-gray-50/50">
                    <td className="py-3 font-medium text-charcoal truncate max-w-[150px]">{inv.partner}</td>
                    <td className="py-3 text-right text-charcoal">{formatCurrency(inv.amount)}</td>
                    <td className="py-3 text-right text-charcoal/70">{formatDate(inv.due_date)}</td>
                    <td className="py-3 text-center">
                      {inv.days_late > 0 ? 
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-semantic-red/10 text-semantic-red">
                          Scaduta ({inv.days_late}gg)
                        </span> : 
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-semantic-yellow/10 text-semantic-yellow">
                          A termine
                        </span>
                      }
                    </td>
                  </tr>
                ))}
                {receivables.length === 0 && (
                  <tr><td colSpan="4" className="py-6 text-center text-charcoal/50">Nessuna fattura cliente aperta.</td></tr>
                )}
              </tbody>
            </table></div>
          </div>
        </div>

        {/* TOP PAGAMENTI */}
        <div className="bg-white rounded p-6 shadow-sm border border-gray-100 flex flex-col">
          <h2 className="text-lg font-medium text-charcoal mb-4 flex items-center gap-2">
            <ArrowUpCircle size={20} className="text-semantic-red" /> Top 5 Debiti da Pagare
          </h2>
          <div className="overflow-x-auto">
            <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-charcoal/60">
                  <th className="pb-3 font-medium">Fornitore</th>
                  <th className="pb-3 font-medium text-right">Importo</th>
                  <th className="pb-3 font-medium text-right">Scadenza</th>
                  <th className="pb-3 font-medium text-center">Stato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {payables.map(inv => (
                  <tr key={inv.id} className="hover:bg-gray-50/50">
                    <td className="py-3 font-medium text-charcoal truncate max-w-[150px]">{inv.partner}</td>
                    <td className="py-3 text-right text-charcoal">{formatCurrency(inv.amount)}</td>
                    <td className="py-3 text-right text-charcoal/70">{formatDate(inv.due_date)}</td>
                    <td className="py-3 text-center">
                      {inv.days_to_due < 0 ? 
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-semantic-red/10 text-semantic-red">
                          Scaduta ({Math.abs(inv.days_to_due)}gg)
                        </span> : 
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-semantic-yellow/10 text-semantic-yellow">
                          Tra {inv.days_to_due} gg
                        </span>
                      }
                    </td>
                  </tr>
                ))}
                {payables.length === 0 && (
                  <tr><td colSpan="4" className="py-6 text-center text-charcoal/50">Nessuna passività registrata.</td></tr>
                )}
              </tbody>
            </table></div>
          </div>
        </div>

      </div>

      {/* RIGA 4: FOOTER SYNC STATUS */}
      <div className="mt-auto bg-charcoal text-beige py-3 px-6 rounded flex flex-col sm:flex-row justify-between items-center text-sm shadow-sm gap-2">
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-beige/70" />
          <span>
            Ultima sincronizzazione Odoo: {lastSync ? lastSync.toLocaleString('it-IT') : 'Mai completata'}
          </span>
          <button onClick={fetchDashboardData} title="Aggiorna Dati Locali" className="ml-2 hover:bg-white/10 p-1 rounded transition">
            <RefreshCw size={14} />
          </button>
        </div>
        <div className="text-beige/70">
          Sync automatico ogni 15 min
        </div>
      </div>

    </div>
  );
};

export default Dashboard;
