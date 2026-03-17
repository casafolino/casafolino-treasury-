import React, { useState, useEffect } from 'react';
import { Search, Filter, Users, Building, ArrowUpRight, ArrowDownRight, FileText, Calendar, CreditCard } from 'lucide-react';

const Partitario = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState(null);
  
  // States for selected partner details
  const [partnerDetails, setPartnerDetails] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [openInvoices, setOpenInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [activeTab, setActiveTab] = useState('ledger');

  // Search Debouncer
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPartners();
    }, 400); // 400ms debounce
    return () => clearTimeout(timer);
  }, [searchTerm, typeFilter]);

  const fetchPartners = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (searchTerm.length >= 3) qs.append('search', searchTerm);
      qs.append('type', typeFilter);
      
      const res = await fetch(`http://localhost:3001/api/partners?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPartners(json.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPartner = async (partner) => {
    setSelectedPartner(partner);
    setActiveTab('ledger');
    try {
      // Fetch KPI profile
      const profRes = await fetch(`http://localhost:3001/api/partners/${partner.id}`);
      if (profRes.ok) setPartnerDetails(await profRes.json());
      
      // Fetch Ledger
      const ledgRes = await fetch(`http://localhost:3001/api/partners/${partner.id}/ledger`);
      if (ledgRes.ok) {
        const json = await ledgRes.json();
        setLedger(json.ledger || []);
      }
      
      // Fetch Open Invoices
      const invRes = await fetch(`http://localhost:3001/api/partners/${partner.id}/open-invoices`);
      if (invRes.ok) setOpenInvoices((await invRes.json()).data || []);
      
      // Fetch Payments
      const payRes = await fetch(`http://localhost:3001/api/partners/${partner.id}/payments`);
      if (payRes.ok) setPayments((await payRes.json()).data || []);

    } catch(e) { console.error(e); }
  };

  const handleExportPdf = () => {
    if (!selectedPartner) return;
    window.open(`http://localhost:3001/api/partners/${selectedPartner.id}/export-pdf`, '_blank');
  };

  const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val || 0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      
      <div className="flex justify-between items-end">
        <div>
            <h1 className="text-3xl font-serif text-olive mb-2">Partitario</h1>
            <p className="text-charcoal/70">Schede anagrafiche, storico movimenti e saldi aperti per partner.</p>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div className="bg-white rounded p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder="Cerca per Nome o Partita IVA (min. 3 caratteri)..." 
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-olive transition-shadow text-charcoal placeholder:text-gray-400"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
        </div>
        <div className="flex items-center gap-2 border border-gray-200 rounded-md px-3 bg-[#fcfbf9]">
            <Filter className="w-4 h-4 text-gray-400" />
            <select 
             className="bg-transparent border-none text-charcoal focus:outline-none text-sm cursor-pointer py-2"
             value={typeFilter}
             onChange={(e) => setTypeFilter(e.target.value)}
            >
                <option value="all">Tutti (Clienti e Fornitori)</option>
                <option value="customer">Solo Clienti</option>
                <option value="supplier">Solo Fornitori</option>
            </select>
        </div>
      </div>

      {/* SPLIT VIEW */}
      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* LISTA RISULTATI */}
        <div className={`transition-all duration-300 ${selectedPartner ? 'lg:w-[35%]' : 'w-full'} bg-white rounded shadow-sm border border-gray-100 overflow-hidden flex flex-col`} style={{ maxHeight: '800px' }}>
             <div className="p-4 border-b border-gray-100 bg-[#fcfbf9] text-xs font-medium text-charcoal/60 uppercase tracking-wider">
                Risultati Ricerca {loading && <span className="ml-2 lowercase italic">(caricamento...)</span>}
             </div>
             <div className="overflow-y-auto flex-1">
                 {partners.length === 0 && !loading && (
                    <div className="p-8 text-center text-charcoal/50">Nessun partner trovato. Inserisci almeno 3 caratteri per cercare.</div>
                 )}
                 <ul className="divide-y divide-gray-50">
                    {partners.map(p => (
                        <li 
                          key={p.id} 
                          onClick={() => handleSelectPartner(p)}
                          className={`p-4 cursor-pointer transition-colors ${selectedPartner?.id === p.id ? 'bg-olive/10 border-l-4 border-olive' : 'hover:bg-gray-50 border-l-4 border-transparent'}`}
                        >
                            <div className="flex justify-between items-start mb-1">
                                <span className="font-semibold text-charcoal">{p.name || 'Sconosciuto'}</span>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-charcoal/70">{p.tipoString}</span>
                            </div>
                            <div className="text-sm text-charcoal/60 mb-2">P.IVA: {p.vat || 'N/D'}</div>
                            <div className="flex justify-between items-center text-sm">
                                <div className="flex gap-3">
                                    <span className="text-gray-500">D: {formatCurrency(p.totale_dare)}</span>
                                    <span className="text-gray-500">A: {formatCurrency(p.totale_avere)}</span>
                                </div>
                                <span className={`font-semibold ${p.saldo > 0 ? 'text-green-600' : p.saldo < 0 ? 'text-red-500' : 'text-charcoal'}`}>
                                    S: {formatCurrency(p.saldo)}
                                </span>
                            </div>
                        </li>
                    ))}
                 </ul>
             </div>
        </div>

        {/* DETTAGLIO PARTNER (SCHEDA) */}
        {selectedPartner && partnerDetails && (
            <div className="flex-1 bg-white rounded shadow-sm border border-gray-100 flex flex-col animate-in fade-in slide-in-from-right-4 duration-300" style={{ maxHeight: '800px' }}>
                
                {/* Header Profilo */}
                <div className="p-6 border-b border-gray-100">
                    <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-olive/10 flex items-center justify-center text-olive">
                                {partnerDetails.category?.includes('supplier') ? <Building className="w-6 h-6" /> : <Users className="w-6 h-6" />}
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-charcoal">{partnerDetails.name}</h2>
                                <p className="text-sm text-charcoal/60">P.IVA / CF: {partnerDetails.vat || 'N/D'}</p>
                            </div>
                        </div>
                        <button 
                         onClick={handleExportPdf}
                         className="flex items-center gap-2 px-4 py-2 border border-olive text-olive rounded-md hover:bg-olive hover:text-white transition-colors text-sm font-medium"
                        >
                            <FileText className="w-4 h-4" />
                            Esporta Partitario PDF
                        </button>
                    </div>

                    {/* KPI Flex */}
                    <div className="grid grid-cols-3 gap-4">
                       <div className="bg-[#fcfbf9] rounded p-3 border border-gray-100 text-center">
                           <div className="text-xs text-charcoal/60 uppercase tracking-wider mb-1">DSO (Media Incassi)</div>
                           <div className="text-lg font-semibold text-charcoal">{partnerDetails.kpi.dso} gg</div>
                       </div>
                       <div className="bg-[#fcfbf9] rounded p-3 border border-gray-100 text-center">
                           <div className="text-xs text-charcoal/60 uppercase tracking-wider mb-1">DPO (Media Pagamenti)</div>
                           <div className="text-lg font-semibold text-charcoal">{partnerDetails.kpi.dpo} gg</div>
                       </div>
                       <div className="bg-[#fcfbf9] rounded p-3 border border-gray-100 text-center">
                           <div className="text-xs text-charcoal/60 uppercase tracking-wider mb-1">Esposizione Aperta</div>
                           <div className="text-lg font-semibold text-orange-600">{formatCurrency(partnerDetails.kpi.exposure)}</div>
                       </div>
                    </div>
                </div>

                {/* TABS */}
                <div className="flex border-b border-gray-100">
                    <button 
                     className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'ledger' ? 'border-b-2 border-olive text-olive bg-olive/5' : 'text-charcoal/60 hover:text-charcoal hover:bg-gray-50'}`}
                     onClick={() => setActiveTab('ledger')}
                    >
                        Dare / Avere Storico
                    </button>
                    <button 
                     className={`flex-1 py-3 text-sm font-medium transition-colors border-l border-gray-100 ${activeTab === 'invoices' ? 'border-b-2 border-olive text-olive bg-olive/5' : 'text-charcoal/60 hover:text-charcoal hover:bg-gray-50'}`}
                     onClick={() => setActiveTab('invoices')}
                    >
                        Fatture Aperte ({openInvoices.length})
                    </button>
                    <button 
                     className={`flex-1 py-3 text-sm font-medium transition-colors border-l border-gray-100 ${activeTab === 'payments' ? 'border-b-2 border-olive text-olive bg-olive/5' : 'text-charcoal/60 hover:text-charcoal hover:bg-gray-50'}`}
                     onClick={() => setActiveTab('payments')}
                    >
                        Storico Pagamenti Bancari
                    </button>
                </div>

                {/* TAB CONTENT: LEDGER */}
                {activeTab === 'ledger' && (
                    <div className="flex-1 overflow-y-auto p-4 bg-[#fcfbf9]">
                        <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                            <thead className="text-xs uppercase text-charcoal/50 sticky top-0 bg-[#fcfbf9] shadow-sm">
                                <tr>
                                    <th className="py-2 px-3 font-medium">Data</th>
                                    <th className="py-2 px-3 font-medium">Doc/Rif</th>
                                    <th className="py-2 px-3 font-medium">Tipo</th>
                                    <th className="py-2 px-3 font-medium text-right">Dare</th>
                                    <th className="py-2 px-3 font-medium text-right">Avere</th>
                                    <th className="py-2 px-3 font-medium text-right">Saldo Progressivo</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {ledger.length === 0 ? (
                                    <tr><td colSpan="6" className="py-8 text-center text-charcoal/50">Nessun movimento a libretto.</td></tr>
                                ) : (
                                    ledger.map((l, i) => (
                                        <tr key={i} className="hover:bg-white transition-colors">
                                            <td className="py-3 px-3 text-charcoal/70">{new Date(l.date).toLocaleDateString('it-IT')}</td>
                                            <td className="py-3 px-3 font-medium text-charcoal">{l.doc_ref || '-'}</td>
                                            <td className="py-3 px-3 text-xs text-charcoal/50 uppercase">{l.doc_type_label}</td>
                                            <td className="py-3 px-3 text-right font-medium text-charcoal/80">{l.dare > 0 ? formatCurrency(l.dare) : '-'}</td>
                                            <td className="py-3 px-3 text-right font-medium text-charcoal/80">{l.avere > 0 ? formatCurrency(l.avere) : '-'}</td>
                                            <td className={`py-3 px-3 text-right font-semibold ${l.saldo > 0 ? 'text-green-600' : l.saldo < 0 ? 'text-red-500' : 'text-charcoal'}`}>
                                                {formatCurrency(l.saldo)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table></div>
                    </div>
                )}

                {/* TAB CONTENT: APERTE */}
                {activeTab === 'invoices' && (
                     <div className="flex-1 overflow-y-auto p-4 bg-[#fcfbf9]">
                        <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                            <thead className="text-xs uppercase text-charcoal/50 sticky top-0 bg-[#fcfbf9] shadow-sm">
                                <tr>
                                    <th className="py-2 px-3 font-medium">Doc/Rif</th>
                                    <th className="py-2 px-3 font-medium">Scadenza</th>
                                    <th className="py-2 px-3 font-medium">Tipo</th>
                                    <th className="py-2 px-3 font-medium text-right">Totale</th>
                                    <th className="py-2 px-3 font-medium text-right text-orange-600">Residuo</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {openInvoices.length === 0 ? (
                                    <tr><td colSpan="5" className="py-8 text-center text-charcoal/50">Nessuna fattura pendente.</td></tr>
                                ) : (
                                    openInvoices.map((inv) => (
                                        <tr key={inv.id} className="hover:bg-white border-l-2 border-orange-400">
                                            <td className="py-3 px-3 font-medium text-charcoal">{inv.origin || 'N/D'}</td>
                                            <td className="py-3 px-3 text-charcoal/70">
                                                {new Date(inv.due_date).toLocaleDateString()}
                                                {inv.days_late > 0 && <span className="ml-2 text-xs text-red-500">({inv.days_late}gg scaduto)</span>}
                                            </td>
                                            <td className="py-3 px-3 text-xs text-charcoal/50 uppercase">{inv.type}</td>
                                            <td className="py-3 px-3 text-right text-charcoal/60">{formatCurrency(inv.amount_total)}</td>
                                            <td className="py-3 px-3 text-right font-bold text-orange-600">{formatCurrency(inv.amount_residual)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table></div>
                     </div>
                )}

                {/* TAB CONTENT: PAGAMENTI BANCARI */}
                {activeTab === 'payments' && (
                     <div className="flex-1 overflow-y-auto p-4 bg-[#fcfbf9]">
                        <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
                            <thead className="text-xs uppercase text-charcoal/50 sticky top-0 bg-[#fcfbf9] shadow-sm">
                                <tr>
                                    <th className="py-2 px-3 font-medium">Data</th>
                                    <th className="py-2 px-3 font-medium">Riferimento Bancario</th>
                                    <th className="py-2 px-3 font-medium">Direzione</th>
                                    <th className="py-2 px-3 font-medium text-right">Importo</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {payments.length === 0 ? (
                                    <tr><td colSpan="4" className="py-8 text-center text-charcoal/50">Storico bancario vuoto.</td></tr>
                                ) : (
                                    payments.map((p) => (
                                        <tr key={p.id} className="hover:bg-white">
                                            <td className="py-3 px-3 text-charcoal/70">{new Date(p.date).toLocaleDateString()}</td>
                                            <td className="py-3 px-3 font-medium text-charcoal">{p.ref || '-'}</td>
                                            <td className="py-3 px-3 text-xs uppercase text-charcoal/50 flex items-center gap-1">
                                                {p.type === 'Incasso' ? <ArrowDownRight className="w-3 h-3 text-green-500" /> : <ArrowUpRight className="w-3 h-3 text-red-400"/>}
                                                {p.type}
                                            </td>
                                            <td className={`py-3 px-3 text-right font-bold ${p.type==='Incasso' ? 'text-green-600' : 'text-red-500'}`}>
                                                {formatCurrency(Math.abs(p.amount))}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table></div>
                     </div>
                )}


            </div>
        )}

      </div>
    </div>
  );
};

export default Partitario;
