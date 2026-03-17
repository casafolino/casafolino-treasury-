import React, { useState, useEffect } from 'react';
import { DownloadCloud, FileText, Send, BellRing, Link, Settings2, FileOutput, Loader2 } from 'lucide-react';

const Report = () => {
    // ---- STATE ----
    const [configs, setConfigs] = useState({
        email_digest: 'false',
        email_address: '',
        telegram_alert: 'false',
        telegram_token: '',
        telegram_chat_id: '',
        alert_cash_threshold: '10000',
        alert_overdue_days: '30',
        alert_negative_forecast_days: '14'
    });
    const [savingSettings, setSavingSettings] = useState(false);
    
    // Dates for CSV
    const [csvFrom, setCsvFrom] = useState('');
    const [csvTo, setCsvTo] = useState('');
    
    // UI Helpers
    const [telegramTestStatus, setTelegramTestStatus] = useState('');

    // ---- LIFECYCLE ----
    useEffect(() => {
        fetch('http://localhost:3001/api/notifications/settings')
            .then(res => res.json())
            .then(data => {
                if(Object.keys(data).length > 0) {
                    setConfigs(prev => ({...prev, ...data}));
                }
            })
            .catch(err => console.error("Error loading settings:", err));
    }, []);

    // ---- HANDLERS ----
    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setConfigs(prev => ({ 
            ...prev, 
            [name]: type === 'checkbox' ? (checked ? 'true' : 'false') : value 
        }));
    };

    const handleSaveSettings = async (e) => {
        e.preventDefault();
        setSavingSettings(true);
        try {
            await fetch('http://localhost:3001/api/notifications/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(configs)
            });
            alert('Impostazioni di notifica salvate con successo!');
        } catch(e) {
            alert('Errore di salvataggio');
        } finally {
            setSavingSettings(false);
        }
    };

    const handleTestTelegram = async () => {
        setTelegramTestStatus('loading');
        try {
            const res = await fetch('http://localhost:3001/api/notifications/test-telegram', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    bot_token: configs.telegram_token, 
                    chat_id: configs.telegram_chat_id 
                })
            });
            const data = await res.json();
            if(data.success) {
                setTelegramTestStatus('success');
                setTimeout(() => setTelegramTestStatus(''), 5000);
            } else {
                setTelegramTestStatus('error - ' + data.message);
                setTimeout(() => setTelegramTestStatus(''), 5000);
            }
        } catch(e) {
            setTelegramTestStatus('error - Eccezione Fetch');
        }
    };

    // Reports Download functions
    const downloadPDF = async (type) => {
        const url = `http://localhost:3001/api/reports/${type}`;
        fetch(url, { method: 'POST' })
            .then(res => res.blob())
            .then(blob => {
                const link = document.createElement('a');
                link.href = window.URL.createObjectURL(blob);
                link.download = `CasaFolino_Report_${type}.pdf`;
                link.click();
            })
            .catch(err => alert("Errore generazione PDF"));
    };

    return (
        <div className="p-8 max-w-7xl mx-auto pb-20">
            <h1 className="text-3xl font-serif text-olive mb-2">Reportistica e Notifiche</h1>
            <p className="text-charcoal/70 mb-8">Estrai documenti consuntivi informativi e configura gli Alert centralizzati verso i canali del team.</p>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* PDF GENERATION CARDS */}
                <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div>
                        <div className="w-12 h-12 bg-semantic-green/10 rounded-full flex items-center justify-center mb-4">
                            <FileText className="text-semantic-green" size={24} />
                        </div>
                        <h2 className="text-xl font-medium text-charcoal mb-2">Report Settimanale Flash</h2>
                        <p className="text-sm text-charcoal/60 mb-4 leading-relaxed">Snapshot ad alta leggibilità. Include la posizione di cassa attuale, le variazioni sugli ultimi 7 giorni ed evidenzia le fatture passate a scadenza e le uscite critiche attese nella settimana successiva.</p>
                    </div>
                    <button onClick={() => downloadPDF('weekly')} className="w-full flex items-center justify-center gap-2 bg-charcoal hover:bg-black text-white px-4 py-2.5 rounded transition-colors font-medium shadow-sm mt-4">
                        <DownloadCloud size={18} /> Scarica PDF Flash
                    </button>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div>
                        <div className="w-12 h-12 bg-olive/10 rounded-full flex items-center justify-center mb-4">
                            <FileText className="text-olive" size={24} />
                        </div>
                        <h2 className="text-xl font-medium text-charcoal mb-2">Report Mensile Tesoriere</h2>
                        <p className="text-sm text-charcoal/60 mb-4 leading-relaxed">Documento completo e paginato. Ideale per la direzione finanza. Mostra il cashflow consuntivo, performance DSO/DPO incassi ed i Top 10 debiti/crediti pendenti con le macro-categorie aggregate.</p>
                    </div>
                    <button onClick={() => downloadPDF('monthly')} className="w-full flex items-center justify-center gap-2 bg-olive hover:bg-olive-dark text-white px-4 py-2.5 rounded transition-colors font-medium shadow-sm mt-4">
                        <DownloadCloud size={18} /> Scarica PDF Completo
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* CSV EXPORT SECTION */}
                <div className="lg:col-span-5 bg-white rounded-xl p-6 shadow-sm border border-gray-100 h-fit">
                    <h2 className="text-xl font-medium text-charcoal mb-6 flex items-center gap-2">
                        <FileOutput className="text-olive" /> Estrazione Flat (CSV)
                    </h2>
                    
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-charcoal/70 mb-1">Da data (Opzionale)</label>
                                <input type="date" value={csvFrom} onChange={(e) => setCsvFrom(e.target.value)} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-charcoal/70 mb-1">A data (Opzionale)</label>
                                <input type="date" value={csvTo} onChange={(e) => setCsvTo(e.target.value)} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive/50" />
                            </div>
                        </div>

                        <div className="pt-4 space-y-3">
                            <a href={`http://localhost:3001/api/reports/export/invoices?from=${csvFrom}&to=${csvTo}`} className="w-full flex items-center justify-between bg-gray-50 hover:bg-gray-100 text-charcoal px-4 py-3 rounded border border-gray-200 transition-colors text-sm font-medium">
                                <span>Elenco Indistinto Fatture</span> <DownloadCloud size={16} className="text-olive" />
                            </a>
                            <a href={`http://localhost:3001/api/reports/export/payments?from=${csvFrom}&to=${csvTo}`} className="w-full flex items-center justify-between bg-gray-50 hover:bg-gray-100 text-charcoal px-4 py-3 rounded border border-gray-200 transition-colors text-sm font-medium">
                                <span>Storico Pagamenti</span> <DownloadCloud size={16} className="text-olive" />
                            </a>
                            <a href={`http://localhost:3001/api/reports/export/bank-movements?from=${csvFrom}&to=${csvTo}`} className="w-full flex items-center justify-between bg-gray-50 hover:bg-gray-100 text-charcoal px-4 py-3 rounded border border-gray-200 transition-colors text-sm font-medium">
                                <span>Riconciliati e Movimenti Bancari</span> <DownloadCloud size={16} className="text-olive" />
                            </a>
                        </div>
                    </div>
                </div>

                {/* NOTIFICATIONS SETTINGS */}
                <div className="lg:col-span-7 bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                    <h2 className="text-xl font-medium text-charcoal mb-6 flex items-center gap-2">
                        <BellRing className="text-olive" /> Allarmi e Notifiche
                    </h2>
                    
                    <form onSubmit={handleSaveSettings} className="space-y-6">
                        {/* Telegram Panel */}
                        <div className="bg-[#f0f9ff] border border-[#bae6fd] rounded-lg p-5">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="bg-[#0284c7] p-2 rounded-full"><Send size={18} className="text-white"/></div>
                                    <h3 className="font-medium text-[#075985]">Bot Telegram Aziendale</h3>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                  <input type="checkbox" name="telegram_alert" checked={configs.telegram_alert === 'true'} onChange={handleInputChange} className="sr-only peer" />
                                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0284c7]"></div>
                                </label>
                            </div>
                            
                            <div className={`space-y-4 transition-all ${configs.telegram_alert === 'true' ? 'opacity-100 h-auto' : 'opacity-50 pointer-events-none'}`}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[#075985] mb-1">Bot Token</label>
                                        <input type="password" name="telegram_token" value={configs.telegram_token} onChange={handleInputChange} className="w-full border border-[#bae6fd] rounded px-3 py-2 text-sm focus:outline-none focus:border-[#0284c7]" placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"/>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[#075985] mb-1">Chat ID (Gruppo o Destinatario)</label>
                                        <input type="text" name="telegram_chat_id" value={configs.telegram_chat_id} onChange={handleInputChange} className="w-full border border-[#bae6fd] rounded px-3 py-2 text-sm focus:outline-none focus:border-[#0284c7]" placeholder="-10012345678"/>
                                    </div>
                                </div>
                                <button type="button" onClick={handleTestTelegram} className="text-xs font-medium text-white bg-[#0284c7] hover:bg-[#0369a1] px-3 py-1.5 rounded transition-colors flex items-center gap-1.5">
                                    {telegramTestStatus === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Link size={14} />} Ping API
                                </button>
                                {telegramTestStatus.includes('success') && <span className="text-xs text-green-600 block">Connessione riuscita!</span>}
                                {telegramTestStatus.includes('error') && <span className="text-xs text-red-600 block">{telegramTestStatus}</span>}
                            </div>
                        </div>

                        {/* Email Panel */}
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-medium text-charcoal">Digest Giornaliero via Email</h3>
                                <label className="relative inline-flex items-center cursor-pointer">
                                  <input type="checkbox" name="email_digest" checked={configs.email_digest === 'true'} onChange={handleInputChange} className="sr-only peer" />
                                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-olive"></div>
                                </label>
                            </div>
                            <div className={`transition-all ${configs.email_digest === 'true' ? 'opacity-100' : 'opacity-40'}`}>
                                <label className="block text-xs font-medium text-charcoal/70 mb-1">Email Destinatario</label>
                                <input type="email" name="email_address" value={configs.email_address} onChange={handleInputChange} className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-olive" placeholder="tesoreria@casafolino.com"/>
                            </div>
                        </div>

                        {/* Threshold Settings */}
                        <div className="border border-gray-100 rounded-lg p-5">
                            <h3 className="font-medium text-charcoal mb-4 flex items-center gap-2"><Settings2 size={16} /> Sensibilità Eventi</h3>
                            <div className="space-y-4">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 bg-gray-50/50 rounded border border-gray-100">
                                    <span className="text-sm text-charcoal">Allarme se Saldo Cassa scende sotto:</span>
                                    <div className="flex items-center">
                                        <span className="bg-gray-100 px-3 py-2 text-sm border border-r-0 border-gray-200 rounded-l">€</span>
                                        <input type="number" name="alert_cash_threshold" value={configs.alert_cash_threshold} onChange={handleInputChange} className="w-24 border border-gray-200 rounded-r px-3 py-2 text-sm focus:outline-none text-right font-medium" />
                                    </div>
                                </div>
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 bg-gray-50/50 rounded border border-gray-100">
                                    <span className="text-sm text-charcoal">Allarme per incassi insoluti (giorni oltre scadenza):</span>
                                    <div className="flex items-center">
                                        <input type="number" name="alert_overdue_days" value={configs.alert_overdue_days} onChange={handleInputChange} className="w-20 border border-t-gray-200 border-b-gray-200 border-l-gray-200 rounded-l px-3 py-2 text-sm focus:outline-none text-right font-medium" />
                                        <span className="bg-gray-100 px-3 py-2 text-sm border border-gray-200 rounded-r">Giorni</span>
                                    </div>
                                </div>
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 bg-gray-50/50 rounded border border-gray-100">
                                    <span className="text-sm text-charcoal">Allarme Voragine Liquidità (saldo forecast minore di zero fno a):</span>
                                    <div className="flex items-center">
                                        <input type="number" name="alert_negative_forecast_days" value={configs.alert_negative_forecast_days} onChange={handleInputChange} className="w-20 border border-t-gray-200 border-b-gray-200 border-l-gray-200 rounded-l px-3 py-2 text-sm focus:outline-none text-right font-medium" />
                                        <span className="bg-gray-100 px-3 py-2 text-sm border border-gray-200 rounded-r">Giorni</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                             <button type="submit" disabled={savingSettings} className="px-6 py-2.5 bg-olive hover:bg-olive-dark text-white rounded text-sm font-medium transition-colors shadow-sm min-w-40 flex justify-center items-center">
                                {savingSettings ? <Loader2 size={16} className="animate-spin" /> : 'Salva Impostazioni'}
                             </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Report;
