import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Wallet, Activity, ArrowUpRight, ArrowDownRight, Building2, Calendar, FileText } from 'lucide-react';

const PosizioneCassa = () => {
  const [data, setData] = useState({
    saldoTotale: 0,
    saldiPerConto: [],
    sparkline: [],
    ultimiMovimenti: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('http://localhost:3001/api/cassa');
        if (!response.ok) throw new Error('Network response was not ok');
        const json = await response.json();
        setData(json);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const formatCurrency = (val) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val);

  if (loading) return <div className="p-8 text-olive">Caricamento posizione cassa...</div>;
  if (error) return <div className="p-8 text-red-600">Errore: {error}</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-serif text-olive mb-2">Posizione Cassa</h1>
        <p className="text-charcoal/70">Overview liquidità disponibile e storico estratti conto.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* KPI: Saldo Totale & Conti */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <div className="bg-white rounded p-6 shadow-sm border border-gray-100 flex flex-col justify-center items-center h-full">
            <div className="flex items-center gap-2 text-charcoal/70 mb-2">
              <Wallet className="w-5 h-5 text-olive" />
              <span className="font-semibold uppercase tracking-wider text-sm">Saldo Totale Netto</span>
            </div>
            <div className="text-5xl font-serif font-bold text-olive">
              {formatCurrency(data.saldoTotale)}
            </div>
          </div>

          <div className="bg-white rounded p-6 shadow-sm border border-gray-100">
             <h3 className="font-semibold text-charcoal mb-4 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-olive" />
                Saldi per Singolo Conto
             </h3>
             <div className="space-y-4">
               {data.saldiPerConto.map((conto, i) => (
                 <div key={i} className="flex justify-between items-center border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                   <span className="text-sm font-medium text-charcoal/80">{conto.nome}</span>
                   <span className="font-semibold text-olive">{formatCurrency(conto.saldo)}</span>
                 </div>
               ))}
               {data.saldiPerConto.length === 0 && <p className="text-sm text-charcoal/50">Nessun conto disponibile.</p>}
             </div>
          </div>
        </div>

        {/* SPARKLINE CHART */}
        <div className="lg:col-span-2 bg-white rounded p-6 shadow-sm border border-gray-100">
           <div className="flex justify-between items-center mb-6">
             <h3 className="font-semibold text-charcoal flex items-center gap-2">
                <Activity className="w-5 h-5 text-olive" />
                Andamento Saldo (Ultimi 30 giorni)
             </h3>
           </div>
           
           <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.sparkline}>
                <defs>
                  <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B6E4A" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#5B6E4A" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(val) => new Date(val).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })} 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#888', fontSize: 12 }} 
                  dy={10}
                />
                <YAxis 
                  domain={['auto', 'auto']} 
                  tickFormatter={(val) => `€ ${(val/1000).toFixed(0)}k`} 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#888', fontSize: 12 }} 
                  width={60}
                />
                <Tooltip 
                  formatter={(value) => [formatCurrency(value), 'Saldo']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString('it-IT')}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="balance" 
                  stroke="#5B6E4A" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorBalance)" 
                />
              </AreaChart>
            </ResponsiveContainer>
           </div>
        </div>
      </div>

      {/* RECENT MOVEMENTS TABLE */}
      <div className="bg-white rounded shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-semibold text-charcoal flex items-center gap-2">
            <Calendar className="w-5 h-5 text-olive" />
            Ultimi Movimenti Bancari (Massimo 50 record)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-sm">
            <thead className="bg-[#fcfbf9] text-charcoal/60 uppercase text-xs border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 font-medium">Data</th>
                <th className="px-6 py-4 font-medium">Controparte</th>
                <th className="px-6 py-4 font-medium">Descrizione / Causale</th>
                <th className="px-6 py-4 font-medium text-right">Importo</th>
                <th className="px-6 py-4 font-medium text-right">Saldo Storico Ricalcolato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.ultimiMovimenti.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-charcoal/50">
                    Nessun movimento trovato nell'estratto conto.
                  </td>
                </tr>
              ) : (
                data.ultimiMovimenti.map((mov) => (
                  <tr key={mov.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-charcoal/80">
                      {new Date(mov.date).toLocaleDateString('it-IT')}
                    </td>
                    <td className="px-6 py-4 font-medium text-charcoal">
                      {mov.partner_name || <span className="text-gray-400 italic">Sconosciuto</span>}
                    </td>
                    <td className="px-6 py-4 text-charcoal/70 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-400" />
                      {mov.ref || '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={`inline-flex items-center gap-1 font-medium ${mov.amount >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {mov.amount >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                        {formatCurrency(Math.abs(mov.amount))}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-semibold text-charcoal/90">
                      {formatCurrency(mov.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      </div>

    </div>
  );
};

export default PosizioneCassa;
