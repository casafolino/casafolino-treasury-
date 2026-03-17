// Seed DB with CasaFolino Default Recurring Costs
export default function initDefaultRecurringCosts(db) {
    const count = db.prepare('SELECT COUNT(*) as c FROM recurring_costs').get();
    
    if (count.c === 0) {
        console.log('🔄 Seeding default CasaFolino recurring costs...');
        
        // Find matching category IDs
        const catAffitti = db.prepare("SELECT id FROM categories WHERE name = 'Affitti'").get()?.id || null;
        const catUtenze = db.prepare("SELECT id FROM categories WHERE name = 'Utenze'").get()?.id || null;
        const catMacchinari = db.prepare("SELECT id FROM categories WHERE name = 'Macchinari/Attrezzature'").get()?.id || null;
        const catConsulenze = db.prepare("SELECT id FROM categories WHERE name = 'Consulenze'").get()?.id || null;
        const catTasse = db.prepare("SELECT id FROM categories WHERE name = 'Tasse/Contributi'").get()?.id || null;

        const defaultCosts = [
            { name: "Affitto capannone Pianopoli", amount: 1500, frequency: "Mensile", payment_day: 5, category_id: catAffitti, notes: "" },
            { name: "Utenze (Luce, Gas, Acqua)", amount: 800, frequency: "Mensile", payment_day: 15, category_id: catUtenze, notes: "" },
            { name: "Leasing Macchinari Imbottigliamento", amount: 2000, frequency: "Mensile", payment_day: 10, category_id: catMacchinari, notes: "Scadenza 2028" },
            { name: "Commercialista Studio D'Addezio", amount: 500, frequency: "Mensile", payment_day: 28, category_id: catConsulenze, notes: "" },
            { name: "Assicurazione Aziendale RC", amount: 1200, frequency: "Trimestrale", payment_day: 1, category_id: catConsulenze, notes: "" },
            { name: "INPS Contributi Dipendenti", amount: 3000, frequency: "Trimestrale", payment_day: 16, category_id: catTasse, notes: "F24" }
        ];

        const stmt = db.prepare(`
            INSERT INTO recurring_costs (name, amount, frequency, payment_day, start_date, end_date, category_id, notes) 
            VALUES (?, ?, ?, ?, date('now'), NULL, ?, ?)
        `);

        // Transaction for faster inserts
        const insertMany = db.transaction((costs) => {
            for (const cost of costs) {
                stmt.run(cost.name, cost.amount, cost.frequency, cost.payment_day, cost.category_id, cost.notes);
            }
        });

        insertMany(defaultCosts);
        console.log(`✅ Seeded ${defaultCosts.length} predefined recurring costs.`);
    }
}
