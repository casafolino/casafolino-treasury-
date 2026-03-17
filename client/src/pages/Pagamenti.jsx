import React, { useState, useEffect } from 'react';
import { Download, Search, AlertTriangle, ArrowRight, X, Clock, User, TrendingDown, TrendingUp, AlertCircle, RefreshCw, CalendarCheck } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val || 0);
const formatDate = (dateStr) => dateStr ? new Date(dateStr).toLocaleDateString('it-IT') : '-';

const bucketDef = [
  { id: 'O>90', label: 'SCADUTE > 90gg', bg: 'bg-red-50', condition: d => d > 90, sortKey: 1 },
  { id: 'O61-90', label: 'SCADUTE 61-90gg', bg: 'bg-orange-50', condition: d => d >= 61 && d <= 90, sortKey: 2 },
  { id: 'O31-60', label: 'SCADUTE 31-60gg', bg: 'bg-yellow-100', condition: d => d >= 31 && d <= 60, sortKey: 3 },
  { id: 'O1-30', label: 'SCADUTE 1-30gg', bg: 'bg-yellow-50', condition: d => d >= 1 && d <= 30, sortKey: 4 },
  { id: 'D0-7', label: 'IN SCADENZA 0-7gg', bg: 'bg-white border-l-4 border-semantic-yellow', condition: d => d <= 0 && d >= -7, sortKey: 5 },
  { id: 'D8-30', label: 'A TERMINE 8-30gg', bg: 'bg-white', condition: d => d < -7 && d >= -30, sortKey: 6 },
  { id: 'D31-60', label: 'A TERMINE 31-60gg', bg: 'bg-white', condition: d => d < -30 && d >= -60, sortKey: 7 },
  { id: 'D>60', label: 'A TERMINE 60+gg', bg: 'bg-white', condition: d => d < -60, sortKey: 8 }
];

const Pagamenti = () => {
  const [kpis, setKpis] = useState({ totale_scaduto: 0, dpo_medio: 0, num_scadute: 0, importo_7gg: 0 });
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtri UI
  const [filterStatus, setFilterStatus] = useState('tutti');
  const [search, setSearch] = useState('');

  // Schedulatore
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [partnerDPO, setPartnerDPO] = useState('N/D');
  const [partnerLoading, setPartnerLoading] = useState(false);

  const fetchKPIs = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/payables/kpi');
      const data = await res.json();
      setKpis(data);
    } catch(e) { console.error('Error fetching KPIs', e); }
  };

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: filterStatus === 'tutti' ? '' : filterStatus,
        search
      });
      const res = await fetch(`http://localhost:3001/api/payables?${params}`);
      const data = await res.json();
      setInvoices(data || []);
    } catch(e) {
      console.error('Error fetching invoices', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKPIs();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInvoices();
    }, 300);
    return () => clearTimeout(timer);
  }, [filterStatus, search]);

  const openPartnerPanel = async (partnerName, partnerId) => {
    setSelectedPartner({ name: partnerName, id: partnerId });
    setPartnerLoading(true);
    try {
      const res = await fetch(`http://localhost:3001/api/payables/partner/${partnerId}`);
      const data = await res.json();
      setPartnerDPO(data.dpo);
    } catch(e) {
      console.error("Partner details failed", e);
    } finally {
      setPartnerLoading(false);
    }
  };

  const closePartnerPanel = () => {
    setSelectedPartner(null);
    setPartnerDPO('N/D');
  };

  const getGroupedInvoices = () => {
    const groups = {};
    bucketDef.forEach(b => groups[b.id] = { info: b, items: [] });
    groups['ALTRO'] = { info: { id: 'ALTRO', label: 'ALTRO', bg: 'bg-gray-50', sortKey: 99 }, items: [] };

    invoices.forEach(inv => {
      const today = new Date();
      today.setHours(0,0,0,0);
      const due = new Date(inv.due_date);
      const diffTime = today - due;
      const daysLate = Math.floor(diffTime / (1000 * 60 * 60 * 24)); // Positivo = in ritardo

      const bkt = bucketDef.find(b => b.condition(daysLate));
      if (bkt) {
        groups[bkt.id].items.push({ ...inv, days_late: daysLate });
      } else {
        groups['ALTRO'].items.push({ ...inv, days_late: daysLate });
      }
    });

    return Object.values(groups)
      .filter(g => g.items.length > 0)
      .sort((a,b) => a.info.sortKey - b.info.sortKey);
  };

  const groups = getGroupedInvoices();

  return (
    <div className="p-6 lg:p-10 max-w-[1440px] mx-auto min-h-screen relative overflow-x-hidden flex flex-col">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-serif text-olive">Pagamenti (Accounts Payable)</h1>
          <p className="text-charcoal/60 mt-1">Gestione scadenze passive e pianificazione esborsi fornitori.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-charcoal/40" />
            <input 
              type="text" 
              placeholder="Cerca fornitore o doc..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 border border-gray-200 rounded text-sm w-48 focus:outline-none focus:border-olive focus:ring-1 focus:ring-olive/50"
            />
          </div>
          
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border border-gray-200 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:border-olive"
          >
            <option value="tutti">Tutti gli Stati</option>
            <option value="Scadute">Scadute</option>
            <option value="In Scadenza">In Scadenza (0-7gg)</option>
            <option value="A Termine">A Termine (&gt; 7gg)</option>
          </select>
        </div>
      </div>

      {/* KPI SECTION */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">Debiti Scaduti AP</h3>
          <div className="text-2xl font-bold text-semantic-red mb-1">{formatCurrency(kpis.totale_scaduto)}</div>
          <div className="text-xs text-charcoal/50 flex flex-wrap gap-1">esposizione passiva totale</div>
        </div>
        
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">DPO Medio (Fornitori)</h3>
          <div className="text-2xl font-bold text-charcoal mb-1">{kpis.dpo_medio} <span className="text-lg font-normal">giorni</span></div>
          <div className="text-xs text-charcoal/50">media giorni pagamento vs data fatturazione</div>
        </div>
        
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">Passivi Scaduti (Num)</h3>
          <div className="text-2xl font-bold text-charcoal mb-1">{kpis.num_scadute}</div>
          <div className="text-xs text-charcoal/50 flex items-center gap-1 text-semantic-red"><AlertTriangle size={12}/> richiedono attenzione</div>
        </div>

        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">Da Pagare Prox 7gg</h3>
          <div className="text-2xl font-bold text-semantic-yellow mb-1">{formatCurrency(kpis.importo_7gg)}</div>
          <div className="text-xs text-charcoal/50">outflow cassa brevissimo termine</div>
        </div>
      </div>

      {/* TABELLA BUCKET */}
      <div className="bg-white shadow-sm border border-gray-100 rounded-lg flex-1 overflow-hidden flex flex-col pb-10">
        <div className="overflow-x-auto">
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm border-collapse">
            <thead className="bg-gray-50 border-b border-gray-100 uppercase text-[10px] tracking-wider text-charcoal/60">
              <tr>
                <th className="py-3 px-4 font-medium min-w-[120px]">Numero</th>
                <th className="py-3 px-4 font-medium">Fornitore AP</th>
                <th className="py-3 px-4 font-medium">Scadenza</th>
                <th className="py-3 px-4 font-medium text-right">Residuo (€)</th>
                <th className="py-3 px-4 font-medium">Scheduling Consigliato (Treasury)</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="5" className="py-10 text-center"><RefreshCw size={24} className="animate-spin mx-auto text-olive"/></td></tr>}
              {!loading && groups.length === 0 && <tr><td colSpan="5" className="py-10 text-center text-charcoal/50">Nessun fornitore da pagare in questa vista.</td></tr>}
              
              {!loading && groups.map((g) => (
                <React.Fragment key={g.info.id}>
                  <tr className="border-b border-t border-gray-100 bg-gray-50/50">
                    <td colSpan="5" className="py-2 px-4 font-semibold text-charcoal/80 text-xs tracking-wider">
                      {g.info.label} <span className="text-charcoal/40 font-normal">({g.items.length})</span>
                    </td>
                  </tr>
                  {g.items.map(inv => (
                    <tr key={inv.id} className={`border-b border-gray-50 hover:bg-olive/5 transition-colors ${g.info.bg}`}>
                      <td className="py-3 px-4 font-medium text-charcoal/80">{inv.origin || `DOC-${inv.id}`}</td>
                      <td className="py-3 px-4">
                        <button 
                          onClick={() => openPartnerPanel(inv.partner_name, inv.partner_id)}
                          className="font-medium text-olive hover:underline hover:text-[#4b5941] text-left truncate max-w-[200px] block"
                        >
                          {inv.partner_name || 'Sconosciuto'}
                        </button>
                      </td>
                      <td className={`py-3 px-4 font-medium ${inv.days_late > 0 ? 'text-semantic-red' : 'text-charcoal/70'}`}>
                        {formatDate(inv.due_date)} {inv.days_late > 0 && <span className="ml-1 text-xs">(-{inv.days_late}gg)</span>}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold">{formatCurrency(inv.amount_residual)}</td>
                      <td className="py-3 px-4">
                        {inv.action_type === 'urgent' && (
                           <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold bg-red-100 text-red-700 border border-red-200">
                             <AlertCircle size={12}/> {inv.payment_suggestion}
                           </span>
                        )}
                        {inv.action_type === 'imminent' && (
                           <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold bg-yellow-100 text-yellow-800 border border-yellow-200">
                             <Clock size={12}/> {inv.payment_suggestion}
                           </span>
                        )}
                        {inv.action_type === 'scheduled' && (
                           <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                             <CalendarCheck size={12}/> {inv.payment_suggestion}
                           </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>

      {/* SCHEDA PARTNER DPO */}
      {selectedPartner && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={closePartnerPanel}></div>
          <div className="w-[400px] max-w-[90vw] bg-beige h-full shadow-2xl z-10 animate-in slide-in-from-right duration-300 border-l border-gray-200 flex flex-col relative">
            <button onClick={closePartnerPanel} className="absolute top-4 right-4 p-2 bg-white rounded-full text-charcoal/50 hover:text-charcoal shadow-sm"><X size={20} /></button>
            <div className="p-6 bg-white border-b border-gray-100">
              <div className="w-12 h-12 bg-olive/10 rounded-full flex items-center justify-center mb-4 text-olive"><User size={24} /></div>
              <h2 className="text-2xl font-serif text-olive leading-tight mb-2">{selectedPartner.name}</h2>
            </div>
            
            <div className="p-6">
              {partnerLoading ? (
                <RefreshCw size={24} className="animate-spin text-olive mx-auto"/>
              ) : (
                <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 text-center">
                   <p className="text-sm text-charcoal/50 mb-2 uppercase tracking-wide font-medium">Days Payable Outstanding (DPO)</p>
                   <div className="text-4xl font-bold text-charcoal">{partnerDPO} <span className="text-xl font-normal text-charcoal/50">gg</span></div>
                   <p className="text-xs text-charcoal/50 mt-4 leading-relaxed bg-gray-50 p-2 rounded">Indica mediamente entro quanti giorni l'azienda salda le fatture presentate da questo fornitore specifico (rispetto alla data emissione del doc).</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Pagamenti;
