import React, { useState, useEffect } from 'react';
import { RefreshCw, Play, CheckCircle2, XCircle, Clock, Plus, Edit2, Trash2, Tag, CalendarClock } from 'lucide-react';

const Impostazioni = () => {
  const [config, setConfig] = useState({
    url: 'https://erp.casafolino.com',
    db: 'folinofood',
    user: 'antonio@casafolino.com',
    apiKey: '2dc3ebf0b251e000b144a21fa5c1e61444d7e9d4'
  });

  const [testStatus, setTestStatus] = useState(null); // 'success', 'error', 'loading', null
  const [testMessage, setTestMessage] = useState('');
  
  const [syncStatus, setSyncStatus] = useState(null); // 'syncing', 'success', 'error'
  const [syncMessage, setSyncMessage] = useState('');
  const [syncData, setSyncData] = useState(null);

  // --- Recurring Costs State ---
  const [costs, setCosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editCostId, setEditCostId] = useState(null);
  
  const initialCostForm = {
    name: '',
    amount: '',
    frequency: 'Mensile',
    payment_day: '1',
    category_id: '',
    start_date: '',
    end_date: '',
    notes: ''
  };
  const [costForm, setCostForm] = useState(initialCostForm);

  const fetchStatus = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/sync/status');
      const data = await response.json();
      setSyncData(data);
    } catch (error) {
      console.error('Failed to fetch sync status', error);
    }
  };

  const fetchRecurringCosts = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/recurring-costs');
      const data = await res.json();
      setCosts(data);
    } catch(e) { console.error('Error fetching costs', e); }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/categories');
      const data = await res.json();
      setCategories(data.filter(c => c.type === 'Uscite')); // Only expenses makes sense for costs
    } catch(e) { console.error('Error fetching categories for dropdown', e); }
  };

  useEffect(() => {
    fetchStatus();
    fetchRecurringCosts();
    fetchCategories();
    // Poll status occasionally
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const handleCostInputChange = (e) => {
    const { name, value } = e.target;
    setCostForm(prev => ({ ...prev, [name]: value }));
  };

  const openAddModal = () => {
    setEditCostId(null);
    setCostForm(initialCostForm);
    setShowModal(true);
  };

  const openEditModal = (cost) => {
    setEditCostId(cost.id);
    setCostForm({
      name: cost.name,
      amount: cost.amount,
      frequency: cost.frequency,
      payment_day: cost.payment_day || '1',
      category_id: cost.category_id || '',
      start_date: cost.start_date || '',
      end_date: cost.end_date || '',
      notes: cost.notes || ''
    });
    setShowModal(true);
  };

  const handleDeleteCost = async (id) => {
    if(!window.confirm("Sei sicuro di voler eliminare questo costo ricorrente?")) return;
    try {
      const res = await fetch(`http://localhost:3001/api/recurring-costs/${id}`, { method: 'DELETE' });
      if(res.ok) fetchRecurringCosts();
    } catch(e) { console.error('Error deleting', e); }
  };

  const handleSaveCost = async (e) => {
    e.preventDefault();
    try {
      const url = editCostId 
        ? `http://localhost:3001/api/recurring-costs/${editCostId}` 
        : `http://localhost:3001/api/recurring-costs`;
      const method = editCostId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(costForm)
      });
      if(res.ok) {
        setShowModal(false);
        fetchRecurringCosts();
      }
    } catch(e) { console.error('Error saving cost', e); }
  };

  const handleTestConnection = async (e) => {
    if (e) e.preventDefault();
    setTestStatus('loading');
    setTestMessage('Test connessione in corso...');

    try {
      const response = await fetch('http://localhost:3001/api/sync/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const data = await response.json();
      
      if (data.success) {
        setTestStatus('success');
        setTestMessage(data.message);
      } else {
        setTestStatus('error');
        setTestMessage(data.message);
      }
    } catch (error) {
      setTestStatus('error');
      setTestMessage('Errore di rete: impossibile raggiungere il server.');
    }
  };

  const handleRunSync = async () => {
    setSyncStatus('syncing');
    setSyncMessage('Sincronizzazione in corso (potrebbe volerci qualche minuto)...');
    
    try {
      const response = await fetch('http://localhost:3001/api/sync/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      
      if (data.success || data.totalImported !== undefined) {
        setSyncStatus('success');
        setSyncMessage(`Sincronizzazione completata! ${data.totalImported} importati, ${data.totalUpdated} aggiornati.`);
        fetchStatus();
      } else if (data.status === 'already_running') {
        setSyncStatus('syncing');
        setSyncMessage('Una sincronizzazione è già in corso in background.');
      } else {
        setSyncStatus('error');
        setSyncMessage('Errore durante la sincronizzazione: ' + (data.errors ? data.errors.join(', ') : 'Errore Sconosciuto'));
      }
    } catch (error) {
      setSyncStatus('error');
      setSyncMessage('Errore di rete: impossibile avviare la sincronizzazione.');
    }
  };

  return (
    <div className="p-8 pb-20 max-w-5xl mx-auto">
      <h1 className="text-3xl font-serif text-olive mb-2">Impostazioni Sistema</h1>
      <p className="text-charcoal/70 mb-8">Configura i parametri dell'applicazione e l'integrazione ERP.</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Odoo Configuration Panel */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-4 mb-6">
            <h2 className="text-xl font-medium text-charcoal flex-1">Integrazione Odoo 18</h2>
            {testStatus === 'success' && <div className="text-xs bg-semantic-green/10 text-semantic-green px-2 py-1 rounded font-medium flex items-center"><CheckCircle2 size={14} className="mr-1"/> Connesso</div>}
            {testStatus === 'error' && <div className="text-xs bg-semantic-red/10 text-semantic-red px-2 py-1 rounded font-medium flex items-center"><XCircle size={14} className="mr-1"/> Errore</div>}
          </div>

          <form onSubmit={handleTestConnection} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal/70 mb-1">Odoo URL</label>
              <input 
                type="url" 
                name="url" 
                value={config.url} 
                onChange={handleInputChange}
                className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive"
                placeholder="https://odoo.example.com"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-charcoal/70 mb-1">Database</label>
                <input 
                  type="text" 
                  name="db" 
                  value={config.db} 
                  onChange={handleInputChange}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-charcoal/70 mb-1">Username</label>
                <input 
                  type="text" 
                  name="user" 
                  value={config.user} 
                  onChange={handleInputChange}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal/70 mb-1">API Key / Password</label>
              <input 
                type="password" 
                name="apiKey" 
                value={config.apiKey} 
                onChange={handleInputChange}
                className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive"
                placeholder="Odoo API Key o Password (solo uso interno)"
              />
              <p className="text-xs text-charcoal/50 mt-1">Nel codice in produzione questa viene sempre letta da .env locale</p>
            </div>
            
            <div className="pt-2">
              <button 
                type="submit" 
                disabled={testStatus === 'loading'}
                className="w-full flex items-center justify-center gap-2 bg-charcoal hover:bg-black text-white px-4 py-2 rounded transition-colors text-sm font-medium disabled:opacity-70"
              >
                {testStatus === 'loading' ? <RefreshCw size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                Testa Connessione ERP
              </button>
            </div>
            
            {testMessage && (
              <div className={`mt-4 p-3 rounded text-sm ${testStatus === 'success' ? 'bg-semantic-green/10 text-semantic-green border border-semantic-green/20' : 'bg-semantic-red/10 text-semantic-red border border-semantic-red/20'}`}>
                {testMessage}
              </div>
            )}
          </form>
        </div>

        {/* Sync Status Panel */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-4 mb-6">
            <h2 className="text-xl font-medium text-charcoal flex-1">Stato Sincronizzazione</h2>
            {syncData?.scheduler?.isRunning ? (
              <div className="text-xs bg-olive/10 text-olive px-2 py-1 rounded font-medium flex items-center">
                <Clock size={14} className="mr-1"/> Scheduler Attivo
              </div>
            ) : null}
          </div>

          <div className="mb-6 space-y-4">
            <div className="bg-beige/50 rounded p-4 border border-gray-100 flex items-start gap-3">
              <Clock className="text-olive mt-0.5 shrink-0" size={18} />
              <div>
                <p className="text-sm font-medium text-charcoal">Ultimo Aggiornamento</p>
                <p className="text-xs text-charcoal/60 mt-0.5">
                  {syncData?.lastSyncDate ? new Date(syncData.lastSyncDate + 'Z').toLocaleString('it-IT') : 'Nessuna sincronizzazione completata.'}
                </p>
              </div>
            </div>
            
            {syncData?.recentLogs && syncData.recentLogs.length > 0 && (
              <div>
                <p className="text-sm font-medium text-charcoal mb-2">Ultimi Log di Sistema</p>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                  {syncData.recentLogs.map((log) => (
                    <div key={log.id} className="text-xs bg-gray-50 p-2 rounded border border-gray-100 flex justify-between">
                      <span className="font-medium text-olive shrink-0">{log.model}</span>
                      <span className="text-charcoal/60 mx-2 truncate">{log.timestamp}</span>
                      <span className="shrink-0">
                        {log.errors ? <span className="text-semantic-red">Errori rilevati</span> : `+${log.records_imported} ~${log.records_updated}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-auto">
            <button 
              onClick={handleRunSync}
              disabled={syncStatus === 'syncing' || syncData?.scheduler?.isSyncingNow}
              className="w-full flex items-center justify-center gap-2 bg-olive hover:bg-[#4b5941] text-white px-4 py-2.5 rounded transition-colors text-sm font-medium shadow-sm disabled:opacity-70"
            >
              {(syncStatus === 'syncing' || syncData?.scheduler?.isSyncingNow) ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Play size={16} />
              )}
              Forza Sincronizzazione Ora
            </button>
            
            {syncMessage && (
              <div className={`mt-3 p-3 rounded text-sm ${
                syncStatus === 'syncing' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                syncStatus === 'success' ? 'bg-semantic-green/10 text-semantic-green border border-semantic-green/20' : 
                'bg-semantic-red/10 text-semantic-red border border-semantic-red/20'
              }`}>
                {syncMessage}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- RECURRING COSTS SECTION --- */}
      <div className="mt-8 bg-white rounded-lg p-6 shadow-sm border border-gray-100 mb-8">
        <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-6">
           <h2 className="text-xl font-medium text-charcoal flex items-center gap-2">
             <CalendarClock className="text-olive" /> Costi Ricorrenti (Burn Rate Fisso)
           </h2>
           <button onClick={openAddModal} className="bg-olive hover:bg-[#4b5941] text-white px-4 py-2 rounded flex items-center gap-2 transition-colors text-sm font-medium shadow-sm">
             <Plus size={16}/> Aggiungi Costo
           </button>
        </div>

        <div className="overflow-x-auto">
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-charcoal/70 bg-gray-50 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 font-medium">Nome Costo</th>
                <th className="py-3 px-4 font-medium text-right">Importo</th>
                <th className="py-3 px-4 font-medium">Cadenza & Giorno</th>
                <th className="py-3 px-4 font-medium">Categoria Assegnata</th>
                <th className="py-3 px-4 font-medium">Periodo Attivo</th>
                <th className="py-3 px-4 font-medium text-right">Azioni</th>
              </tr>
            </thead>
            <tbody>
              {costs.length === 0 ? (
                <tr>
                   <td colSpan="6" className="py-8 text-center text-charcoal/50">Nessun costo ricorrente configurato.</td>
                </tr>
              ) : (
                costs.map(cost => (
                  <tr key={cost.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4 font-medium text-charcoal">
                        {cost.name}
                        {cost.notes && <p className="text-[10px] text-charcoal/50 font-normal truncate max-w-[200px] mt-0.5">{cost.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-right font-medium">{new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(cost.amount || 0)}</td>
                    <td className="py-3 px-4">
                        <span className="bg-gray-100 px-2 py-1 rounded text-xs">{cost.frequency}</span>
                        <span className="text-xs text-charcoal/60 ml-2">Giorno: {cost.payment_day}</span>
                    </td>
                    <td className="py-3 px-4">
                        {cost.category_name ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border" style={{ backgroundColor: (cost.category_color||'#ccc')+'15', borderColor: (cost.category_color||'#ccc')+'30', color: cost.category_color||'#333' }}>
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cost.category_color||'#ccc' }}></span>
                                {cost.category_name}
                            </span>
                        ) : <span className="text-xs text-charcoal/40 italic">Non Assegnata</span>}
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal/70">
                        Da: {cost.start_date ? new Date(cost.start_date).toLocaleDateString('it-IT') : 'N/D'}<br/>
                        A: {cost.end_date ? new Date(cost.end_date).toLocaleDateString('it-IT') : <span className="text-olive italic font-medium">In corso</span>}
                    </td>
                    <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                           <button onClick={() => openEditModal(cost)} className="p-1.5 text-charcoal/50 hover:text-olive hover:bg-olive/10 rounded transition-colors"><Edit2 size={16}/></button>
                           <button onClick={() => handleDeleteCost(cost.id)} className="p-1.5 text-charcoal/50 hover:text-semantic-red hover:bg-semantic-red/10 rounded transition-colors"><Trash2 size={16}/></button>
                        </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      </div>

      {/* --- ADD/EDIT MODAL --- */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-serif text-olive">{editCostId ? 'Modifica Costo Ricorrente' : 'Nuovo Costo Ricorrente'}</h2>
                    <button onClick={() => setShowModal(false)} className="text-charcoal/50 hover:text-charcoal"><XCircle size={24}/></button>
                </div>

                <form onSubmit={handleSaveCost} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Descrizione Uscita</label>
                            <input type="text" name="name" required value={costForm.name} onChange={handleCostInputChange} placeholder="es. Affitto Capannone" className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive" />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Importo Uscita (€)</label>
                            <input type="number" step="0.01" name="amount" required value={costForm.amount} onChange={handleCostInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive text-right font-medium" />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Categoria Contabile</label>
                            <select name="category_id" required value={costForm.category_id} onChange={handleCostInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive bg-white">
                                <option value="">-- Seleziona --</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Cadenza</label>
                            <select name="frequency" required value={costForm.frequency} onChange={handleCostInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive bg-white">
                                <option value="Mensile">Mensile</option>
                                <option value="Trimestrale">Trimestrale</option>
                                <option value="Semestrale">Semestrale</option>
                                <option value="Annuale">Annuale</option>
                                <option value="Settimanale">Settimanale</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Giorno di Pagamento Fisso</label>
                            <div className="flex items-center gap-2">
                                <input type="number" min="1" max="28" name="payment_day" required value={costForm.payment_day} onChange={handleCostInputChange} className="w-24 border border-gray-200 rounded px-3 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive font-medium" />
                                <span className="text-xs text-charcoal/50">(1-28 del mese)</span>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Valido Da Data</label>
                            <input type="date" name="start_date" required value={costForm.start_date} onChange={handleCostInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive text-charcoal/80" />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Valido Fino A Data <span className="text-xs font-normal">(Opzionale)</span></label>
                            <input type="date" name="end_date" value={costForm.end_date} onChange={handleCostInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive text-charcoal/80" />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-charcoal/70 mb-1">Note</label>
                            <input type="text" name="notes" value={costForm.notes} onChange={handleCostInputChange} placeholder="es. Coordinate contrattuali..." className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50 focus:border-olive" />
                        </div>
                    </div>

                    <div className="pt-6 flex justify-end gap-3 border-t border-gray-100 mt-6">
                        <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-medium text-charcoal/70 hover:bg-gray-100 rounded transition-colors">Annulla</button>
                        <button type="submit" className="px-6 py-2 bg-olive hover:bg-olive-dark text-white rounded text-sm font-medium transition-colors shadow-sm">Salva Modifiche</button>
                    </div>
                </form>
            </div>
        </div>
      )}

    </div>
  );
};

export default Impostazioni;
