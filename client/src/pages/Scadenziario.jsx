import React, { useState, useEffect } from 'react';
import { Download, Search, AlertTriangle, ArrowRight, X, Clock, User, TrendingDown, TrendingUp, AlertCircle, RefreshCw, Mail, CheckCircle2, ClipboardCopy } from 'lucide-react';

// Helpers format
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

const Scadenziario = () => {
  const [activeTab, setActiveTab] = useState('aging'); // 'aging', 'dunning'
  const [kpis, setKpis] = useState({ totaleScaduto: 0, dsoMedio: 0, numScadute: 0, inScadenza7gg: 0 });
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtri UI
  const [filterType, setFilterType] = useState('tutti'); // tutti, attive, passive
  const [filterStatus, setFilterStatus] = useState('tutti'); // tutti, scadute, in_scadenza, a_termine
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState('due_date');
  const [sortOrder, setSortOrder] = useState('asc');

  // Dunning UI States
  const [dunningLogs, setDunningLogs] = useState({}); // { invoiceId: [logs...] }
  const [generatingDunning, setGeneratingDunning] = useState(null); // ID fattura in corso di generazione
  const [sendingEmail, setSendingEmail] = useState(null); // ID fattura per caricamento email

  // Customer Slide Over panel
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [partnerDetails, setPartnerDetails] = useState(null);
  const [partnerLoading, setPartnerLoading] = useState(false);

  const fetchKPIs = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/receivables/kpi');
      const data = await res.json();
      setKpis(data);
    } catch(e) { console.error('Error fetching KPIs', e); }
  };

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: filterType,
        status: filterStatus,
        search,
        sortby: sortCol,
        order: sortOrder
      });
      const res = await fetch(`http://localhost:3001/api/receivables?${params}`);
      const data = await res.json();
      setInvoices(data.data || []);
    } catch(e) {
      console.error('Error fetching invoices', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKPIs();
  }, []); // kpi iniziali una volta

  useEffect(() => {
    // debounce filter typing slightly
    const timer = setTimeout(() => {
      fetchInvoices();
    }, 300);
    return () => clearTimeout(timer);
  }, [filterType, filterStatus, search, sortCol, sortOrder]);

  const handleExport = () => {
    // triggers browser download attachment
    window.location.href = `http://localhost:3001/api/receivables/export`;
  };

  const openPartnerPanel = async (id) => {
    setSelectedPartner(id);
    setPartnerLoading(true);
    try {
      const res = await fetch(`http://localhost:3001/api/receivables/partner/${id}`);
      const data = await res.json();
      setPartnerDetails(data);
    } catch(e) {
      console.error("Partner details failed", e);
    } finally {
      setPartnerLoading(false);
    }
  };

  const closePartnerPanel = () => {
    setSelectedPartner(null);
    setPartnerDetails(null);
  };

  // --- DUNNING LOGIC ---
  const fetchDunningLogs = async (invoiceId) => {
    try {
      const res = await fetch(`http://localhost:3001/api/dunning/${invoiceId}`);
      const logs = await res.json();
      setDunningLogs(prev => ({ ...prev, [invoiceId]: logs }));
    } catch(e) { console.error("Error fetching logs", e); }
  };

  const handleGenerateDunning = async (invoice) => {
    setGeneratingDunning(invoice.id);
    try {
      // 1. Get Template from API
      const res = await fetch(`http://localhost:3001/api/dunning/generate/${invoice.id}`, { method: 'POST' });
      const { subject, body } = await res.json();
      
      // 2. Copy to Clipboard
      const textToCopy = `Oggetto: ${subject}\n\n${body}`;
      await navigator.clipboard.writeText(textToCopy);
      
      // 3. Log into Backend
      await fetch(`http://localhost:3001/api/dunning/log/${invoice.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'copied_to_clipboard', details: 'Template Text Appunti' })
      });

      // 4. Update Logs Badge
      fetchDunningLogs(invoice.id);
      alert('Sollecito generato e copiato negli appunti! Il contatore è stato aggiornato.');
    } catch(e) {
      console.error("Dunning generation error", e);
      alert('Impossibile generare il sollecito.');
    } finally {
      setGeneratingDunning(null);
    }
  };

  const handleSendEmail = async (invoice) => {
    // Basic fallback logic per l'email visto che non la importiamo palesemente da odoo ancora
    const fallbackEmail = `contabilita@${invoice.partner_name.replace(/[^a-zA-Z]/g, '').toLowerCase()}.it`;
    const emailTarget = window.prompt("Conferma indirizzo email del cliente a cui inviare il sollecito:", fallbackEmail);
    if(!emailTarget) return;

    setSendingEmail(invoice.id);
    try {
      // Genera draft
      const resTemp = await fetch(`http://localhost:3001/api/dunning/generate/${invoice.id}`, { method: 'POST' });
      const { subject, body } = await resTemp.json();

      // Invia via SMTP
      const resSend = await fetch(`http://localhost:3001/api/dunning/send-email/${invoice.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: emailTarget, subject, body })
      });
      
      const sendResult = await resSend.json();
      if (resSend.ok && sendResult.success) {
         fetchDunningLogs(invoice.id);
         alert('Email inviata con successo al server SMTP!');
      } else {
         alert('Errore invio email: ' + (sendResult.error || 'Server non configurato.'));
      }
    } catch(e) {
      alert('Impossibile contattare il server email.');
    } finally {
      setSendingEmail(null);
    }
  };

  // Carica i log dei solleciti per le fatture scadute attive
  useEffect(() => {
    if (activeTab === 'dunning') {
       const overdue = invoices.filter(inv => inv.days_late > 0 && inv.type.includes('out'));
       overdue.forEach(inv => fetchDunningLogs(inv.id));
    }
  }, [activeTab, invoices]);
  // --- END DUNNING LOGIC ---

  // Raggruppa in bucket per rendering tabella
  const getGroupedInvoices = () => {
    const groups = {};
    bucketDef.forEach(b => groups[b.id] = { info: b, items: [] });
    // bucket "ALTRO" per fallback safety
    groups['ALTRO'] = { info: { id: 'ALTRO', label: 'ALTRO', bg: 'bg-gray-50', sortKey: 99 }, items: [] };

    invoices.forEach(inv => {
      const bkt = bucketDef.find(b => b.condition(inv.days_late));
      if (bkt) {
        groups[bkt.id].items.push(inv);
      } else {
        groups['ALTRO'].items.push(inv);
      }
    });

    // Ritorna un array ordinato per display
    return Object.values(groups)
      .filter(g => g.items.length > 0)
      .sort((a,b) => a.info.sortKey - b.info.sortKey);
  };

  const handleSort = (col) => {
    if (sortCol === col) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortCol(col);
      setSortOrder('asc');
    }
  };

  const getSortIcon = (col) => sortCol === col ? (sortOrder === 'asc' ? '↑' : '↓') : '';

  const groups = getGroupedInvoices();

  return (
    <div className="p-6 lg:p-10 max-w-[1440px] mx-auto min-h-screen relative overflow-x-hidden flex flex-col">
      
      {/* HEADER E FILTRI TOP BAR */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-serif text-olive">Scadenziario (Aging)</h1>
          <p className="text-charcoal/60 mt-1">Gestione scadenze e analisi esposizione creditizia.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-charcoal/40" />
            <input 
              type="text" 
              placeholder="Cerca partner o fattura..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 border border-gray-200 rounded text-sm w-48 focus:outline-none focus:border-olive focus:ring-1 focus:ring-olive/50"
            />
          </div>
          
          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value)}
            className="border border-gray-200 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:border-olive"
          >
            <option value="tutti">Tutti i Tipi</option>
            <option value="attive">Solo Attive (Clienti)</option>
            <option value="passive">Solo Passive (Fornitori)</option>
          </select>
          
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border border-gray-200 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:border-olive"
          >
            <option value="tutti">Tutti gli Stati</option>
            <option value="scadute">Scadute</option>
            <option value="in_scadenza">In Scadenza (0-7gg)</option>
            <option value="a_termine">A Termine (&gt; 7gg)</option>
          </select>
          
          <button 
            onClick={handleExport}
            className="border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 px-4 py-2 rounded text-sm font-medium transition shadow-sm text-charcoal"
          >
            <Download size={16} /> Esporta CSV
          </button>
        </div>
      </div>

      {/* INTESTAZIONE TABS */}
      <div className="flex items-center gap-6 border-b border-gray-200 mb-6">
        <button 
          onClick={() => setActiveTab('aging')}
          className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === 'aging' ? 'text-olive' : 'text-charcoal/50 hover:text-charcoal'}`}
        >
          Elenco Scadenze
          {activeTab === 'aging' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-olive rounded-t"></div>}
        </button>
        <button 
          onClick={() => setActiveTab('dunning')}
          className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === 'dunning' ? 'text-olive' : 'text-charcoal/50 hover:text-charcoal'}`}
        >
          Centro Solleciti
          {activeTab === 'dunning' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-olive rounded-t"></div>}
          <span className="ml-2 bg-red-100 text-red-700 py-0.5 px-2 rounded-full text-xs font-bold">
            {invoices.filter(inv => inv.days_late > 0 && inv.type.includes('out')).length}
          </span>
        </button>
      </div>

      {activeTab === 'aging' && (
        <>
          {/* KPI SECTION */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">Totale Scaduto</h3>
          <div className="text-2xl font-bold text-semantic-red mb-1">{formatCurrency(kpis.totaleScaduto)}</div>
          <div className="text-xs text-charcoal/50 flex flex-wrap gap-1">esposizione critica totale</div>
        </div>
        
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">DSO Medio Aziendale</h3>
          <div className="text-2xl font-bold text-charcoal mb-1">{kpis.dsoMedio} <span className="text-lg font-normal">giorni</span></div>
          <div className="text-xs text-charcoal/50">incasso dal momento della fatturazione</div>
        </div>
        
        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">Num. Fatture Scadute</h3>
          <div className="text-2xl font-bold text-charcoal mb-1">{kpis.numScadute}</div>
          <div className="text-xs text-charcoal/50 flex items-center gap-1 text-semantic-red"><AlertTriangle size={12}/> richiede attenzione</div>
        </div>

        <div className="bg-white rounded p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-medium text-charcoal/70 mb-1">In Scadenza Prox 7gg</h3>
          <div className="text-2xl font-bold text-semantic-yellow mb-1">{formatCurrency(kpis.inScadenza7gg)}</div>
          <div className="text-xs text-charcoal/50">cash flow atteso/in uscita a breve</div>
        </div>
      </div>

      {/* TABELLA E BUCKET AGING */}
      <div className="bg-white shadow-sm border border-gray-100 rounded-lg flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm border-collapse">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr className="text-charcoal/70">
                <th className="py-3 px-4 font-medium min-w-[120px]">Numero</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition" onClick={() => handleSort('partner')}>Partner {getSortIcon('partner')}</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition" onClick={() => handleSort('date')}>Data {getSortIcon('date')}</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition" onClick={() => handleSort('due_date')}>Scadenza {getSortIcon('due_date')}</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition text-right" onClick={() => handleSort('amount_total')}>Importo Totale {getSortIcon('amount_total')}</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition text-right" onClick={() => handleSort('amount_residual')}>Residuo {getSortIcon('amount_residual')}</th>
                <th className="py-3 px-4 font-medium cursor-pointer hover:bg-gray-100 transition text-center" onClick={() => handleSort('days_late')}>GG Ritardo {getSortIcon('days_late')}</th>
                <th className="py-3 px-4 font-medium text-center">Badges</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="8" className="py-10 text-center"><RefreshCw size={24} className="animate-spin mx-auto text-olive"/></td></tr>}
              {!loading && groups.length === 0 && <tr><td colSpan="8" className="py-10 text-center text-charcoal/50">Nessun record trovato per i filtri correnti.</td></tr>}
              
              {!loading && groups.map((g) => (
                <React.Fragment key={g.info.id}>
                  {/* Bucket Header */}
                  <tr className="border-b border-t border-gray-100 bg-gray-50/50">
                    <td colSpan="8" className="py-2 px-4 font-semibold text-charcoal/80 text-xs tracking-wider">
                      {g.info.label} <span className="text-charcoal/40 font-normal">({g.items.length})</span>
                    </td>
                  </tr>
                  
                  {/* Invoice Rows */}
                  {g.items.map(inv => (
                    <tr key={inv.id} className={`border-b border-gray-50 hover:bg-olive/5 transition-colors ${g.info.bg}`}>
                      <td className="py-3 px-4 font-medium text-charcoal/80">{inv.origin || `INV-${inv.id}`}</td>
                      <td className="py-3 px-4">
                        <button 
                          onClick={() => openPartnerPanel(inv.partner_id)}
                          className="font-medium text-olive hover:underline hover:text-[#4b5941] text-left truncate max-w-[200px] block"
                        >
                          {inv.partner || 'Sconosciuto'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-charcoal/70">{formatDate(inv.date)}</td>
                      <td className={`py-3 px-4 font-medium ${inv.days_late > 0 ? 'text-semantic-red' : 'text-charcoal/70'}`}>{formatDate(inv.due_date)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(inv.amount_total)}</td>
                      <td className="py-3 px-4 text-right font-semibold">{formatCurrency(inv.amount_residual)}</td>
                      <td className="py-3 px-4 text-center">
                         {inv.days_late > 0 ? 
                           <span className="text-semantic-red font-bold">+{inv.days_late}</span> : 
                           <span className="text-charcoal/50">{inv.days_late}</span>
                         }
                      </td>
                      <td className="py-3 px-4 flex justify-center gap-1 flex-wrap">
                        {inv.type.includes('out') ? 
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-bold border border-blue-100">CLIENTE</span> :
                          <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-bold border border-purple-100">FORN.</span>
                        }
                        {inv.type.includes('refund') && <span className="px-2 py-0.5 bg-gray-100 text-charcoal/70 rounded text-[10px] font-bold border border-gray-200">ND/NC</span>}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
      </>
      )}

      {/* TAB SOLLECITI (DUNNING) */}
      {activeTab === 'dunning' && (
        <div className="bg-white shadow-sm border border-gray-100 rounded-lg flex-1 overflow-hidden p-6 pb-10">
          <div className="mb-6 border-b border-gray-100 pb-4">
             <h2 className="text-xl font-serif text-olive flex items-center gap-2"><Mail size={20}/> Centro Gestione Solleciti</h2>
             <p className="text-sm text-charcoal/60 mt-1">Gestisci le comunicazioni per i crediti scaduti. Le email includono il template ufficiale e le coordinate bancarie.</p>
          </div>

          <div className="space-y-6">
            {Object.entries(invoices.filter(inv => inv.days_late > 0 && inv.type.includes('out')).reduce((acc, inv) => {
               const p = inv.partner_name || 'Sconosciuto';
               if (!acc[p]) acc[p] = [];
               acc[p].push(inv);
               return acc;
            }, {})).map(([partnerName, partnerInvoices]) => (
              <div key={partnerName} className="border border-gray-200 rounded-lg p-5">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-charcoal flex items-center gap-2"><User size={18} className="text-olive"/> {partnerName}</h3>
                  <span className="text-sm font-bold bg-gray-100 px-3 py-1 rounded text-charcoal/80">Esposizione: {formatCurrency(partnerInvoices.reduce((sum, i) => sum + i.amount_residual, 0))}</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {partnerInvoices.map(inv => {
                    const logs = dunningLogs[inv.id] || [];
                    const hasLogs = logs.length > 0;
                    const isGenerating = generatingDunning === inv.id;

                    return (
                      <div key={inv.id} className={`p-4 rounded border transition-colors relative ${hasLogs ? 'bg-orange-50/50 border-orange-200' : 'bg-red-50/30 border-red-100'}`}>
                        {hasLogs && <div className="absolute -top-2 -right-2 bg-orange-500 text-white w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shadow-sm">{logs.length}</div>}
                        
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-medium text-charcoal">{inv.origin || `DOC-${inv.id}`}</span>
                          <span className="font-bold text-semantic-red">{formatCurrency(inv.amount_residual)}</span>
                        </div>
                        <div className="text-xs text-charcoal/60 mb-4">
                          <p>Scaduta il: <strong>{formatDate(inv.due_date)}</strong> <span className="text-semantic-red">({inv.days_late}gg fa)</span></p>
                          {hasLogs && <p className="mt-1 flex items-center gap-1 text-orange-600"><CheckCircle2 size={12}/> Ultimo: {new Date(logs[0].sent_at).toLocaleDateString('it-IT')}</p>}
                        </div>
                        
                        <div className="flex gap-2 mt-4">
                          <button 
                            onClick={() => handleGenerateDunning(inv)}
                            disabled={isGenerating || sendingEmail === inv.id}
                            className="flex-1 py-2 bg-white border border-gray-200 rounded text-xs font-medium text-charcoal hover:bg-gray-50 flex justify-center items-center gap-1.5 shadow-sm disabled:opacity-50 transition-colors"
                          >
                            {isGenerating ? <RefreshCw size={14} className="animate-spin text-olive" /> : <ClipboardCopy size={14} className="text-olive" />}
                            Testo
                          </button>
                          
                          <button 
                            onClick={() => handleSendEmail(inv)}
                            disabled={sendingEmail === inv.id || isGenerating}
                            className="flex-1 py-2 bg-olive border border-olive rounded text-xs font-medium text-white hover:bg-olive/90 flex justify-center items-center gap-1.5 shadow-sm disabled:opacity-50 transition-colors"
                          >
                            {sendingEmail === inv.id ? <RefreshCw size={14} className="animate-spin text-white" /> : <Mail size={14} className="text-white" />}
                            Invia Email
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            
            {invoices.filter(inv => inv.days_late > 0 && inv.type.includes('out')).length === 0 && (
              <div className="text-center py-12 text-charcoal/50">
                 <CheckCircle2 size={48} className="mx-auto mb-4 text-semantic-green/40"/>
                 <p className="text-lg font-medium text-charcoal/70">Nessuna fattura cliente scaduta.</p>
                 <p className="text-sm">Tutti i crediti sono regolari o i pagamenti sono in linea.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCHEDA CLIENTE SLIDE-OVER */}
      {selectedPartner && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Overlay scuro per chiudere cliccando fuori */}
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={closePartnerPanel}></div>
          
          <div className="w-[450px] max-w-[90vw] bg-beige h-full shadow-2xl z-10 animate-in slide-in-from-right duration-300 border-l border-gray-200 flex flex-col relative">
            <button onClick={closePartnerPanel} className="absolute top-4 right-4 p-2 bg-white rounded-full text-charcoal/50 hover:text-charcoal hover:bg-gray-100 shadow-sm transition-colors z-20">
              <X size={20} />
            </button>
            
            {partnerLoading && (
              <div className="flex-1 flex justify-center items-center"><RefreshCw size={24} className="animate-spin text-olive"/></div>
            )}
            
            {!partnerLoading && partnerDetails && (
              <>
                <div className="p-6 bg-white border-b border-gray-100">
                  <div className="w-12 h-12 bg-olive/10 rounded-full flex items-center justify-center mb-4 text-olive">
                    <User size={24} />
                  </div>
                  <h2 className="text-2xl font-serif text-olive">{partnerDetails.partner.name}</h2>
                  <p className="text-charcoal/60 text-sm mt-1">P.IVA / C.F: <span className="font-mono">{partnerDetails.partner.vat || 'N/A'}</span></p>
                </div>

                <div className="p-6 flex-1 overflow-y-auto mb-20 custom-scrollbar">
                  
                  {/* Indicatori Sintetici Cliente */}
                  <h3 className="font-medium text-charcoal mb-3 flex items-center gap-2"><ArrowRight size={16}/> Sintesi Commerciale</h3>
                  <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-xs text-charcoal/50 mb-1">DSO Cliente Storico</p>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-bold text-charcoal">{partnerDetails.metrics.dso}gg</span>
                        <div className={`flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded ${partnerDetails.metrics.dsoTrend === 'up' ? 'text-semantic-red bg-semantic-red/10' : 'text-semantic-green bg-semantic-green/10'}`}>
                           {partnerDetails.metrics.dsoTrend === 'up' ? <TrendingUp size={12}/> : <TrendingDown size={12}/>}
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-xs text-charcoal/50 mb-1">Rischio Media</p>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {partnerDetails.metrics.risk === 'green' && 'Stabile / Veloce'}
                          {partnerDetails.metrics.risk === 'yellow' && 'Attenzione Media'}
                          {partnerDetails.metrics.risk === 'red' && 'Ritardi Cronici'}
                        </span>
                        <div className={`w-3 h-3 rounded-full ${
                          partnerDetails.metrics.risk === 'green' ? 'bg-semantic-green shadow-[0_0_8px_rgba(39,174,96,0.6)]' :
                          partnerDetails.metrics.risk === 'yellow' ? 'bg-semantic-yellow shadow-[0_0_8px_rgba(243,156,18,0.6)]' :
                          'bg-semantic-red shadow-[0_0_8px_rgba(192,57,43,0.6)]'
                        }`}></div>
                      </div>
                    </div>

                    <div className="col-span-2 bg-olive text-white p-4 rounded-lg shadow-sm">
                      <p className="text-xs text-white/70 mb-1">Esposizione Totale Attuale</p>
                      <div className="text-3xl font-bold">{formatCurrency(partnerDetails.metrics.totalExposure)}</div>
                    </div>
                  </div>

                  {/* Lista Fatture */}
                  <h3 className="font-medium text-charcoal mb-3 flex items-center gap-2"><ArrowRight size={16}/> Partite Aperte ({partnerDetails.invoices.length})</h3>
                  <div className="space-y-3">
                    {partnerDetails.invoices.map(inv => (
                       <div key={inv.id} className="bg-white p-3 rounded shadow-sm border border-gray-100 text-sm">
                         <div className="flex justify-between font-medium mb-1">
                           <span>{inv.origin || `Documento #${inv.id}`}</span>
                           <span>{formatCurrency(inv.amount_residual)}</span>
                         </div>
                         <div className="flex justify-between text-xs text-charcoal/60">
                           <span>Scadenza: {formatDate(inv.due_date)}</span>
                           {inv.days_late > 0 ? 
                             <span className="text-semantic-red flex items-center gap-1"><AlertCircle size={10}/> Ritardo {inv.days_late}gg</span> : 
                             <span className="text-semantic-green flex items-center gap-1"><Clock size={10}/> Fra {-inv.days_late}gg</span>
                           }
                         </div>
                       </div>
                    ))}
                    {partnerDetails.invoices.length === 0 && (
                      <p className="text-sm text-charcoal/50 text-center py-4 bg-white rounded border border-gray-100">Nessuna partita aperta presente.</p>
                    )}
                  </div>
                </div>
                
                <div className="p-4 bg-white border-t border-gray-100 absolute bottom-0 w-full flex justify-end">
                   <button onClick={closePartnerPanel} className="px-4 py-2 border border-gray-200 text-charcoal rounded hover:bg-gray-50 text-sm font-medium">Chiudi Pannello</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default Scadenziario;
