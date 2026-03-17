import db from '../db/database.js';

export const categorizeTransaction = (description, partnerName, accountCode, type) => {
    // 1. Fetch all categories
    const categories = db.prepare('SELECT * FROM categories WHERE type = ?').all(type);
    
    // 2. Default to "Non Categorizzato"
    const fallbackCategory = categories.find(c => c.name === 'Non Categorizzato');
    
    for (const category of categories) {
        if (!category.rules_json) continue;
        
        try {
            const rules = JSON.parse(category.rules_json);
            
            // Applica le regole in OR all'interno della categoria (se una matcia, è quella giusta)
            // Se si preferisce AND, cambiamo la logica, ma solitamente per le categorie si usano vari trigger.
            for (const rule of rules) {
                // { type: 'account|partner|description', value: '...' }
                
                if (rule.type === 'account' && accountCode) {
                    if (accountCode.toString().includes(rule.value)) {
                        return category.id;
                    }
                }
                
                if (rule.type === 'partner' && partnerName) {
                    if (partnerName.toLowerCase().includes(rule.value.toLowerCase())) {
                        return category.id;
                    }
                }
                
                if (rule.type === 'description' && description) {
                    if (description.toLowerCase().includes(rule.value.toLowerCase())) {
                        return category.id;
                    }
                }
            }
        } catch (e) {
            console.error('Error parsing rules for category', category.id, e);
        }
    }
    
    return fallbackCategory ? fallbackCategory.id : null;
};

// Funzione batch che processa tutti i record senza categoria e prova a categorizzarli
export const applyAutoCategorization = () => {
    // Invoices
    const processInvoices = db.prepare(`SELECT id, partner_name, origin, type FROM invoices WHERE category_id IS NULL`).all();
    const updateInvoice = db.prepare(`UPDATE invoices SET category_id = ? WHERE id = ?`);
    let invUpdates = 0;
    
    processInvoices.forEach(inv => {
        const catType = inv.type.includes('out') ? 'Entrata' : 'Uscita';
        const id = categorizeTransaction(inv.origin, inv.partner_name, null, catType);
        if (id) {
            updateInvoice.run(id, inv.id);
            invUpdates++;
        }
    });

    // Payments
    const processPayments = db.prepare(`SELECT id, ref, partner_name, type FROM payments WHERE category_id IS NULL AND state = 'posted'`).all();
    const updatePayment = db.prepare(`UPDATE payments SET category_id = ? WHERE id = ?`);
    let payUpdates = 0;
    
    processPayments.forEach(pay => {
        const catType = pay.type === 'outbound' ? 'Uscita' : 'Entrata'; // Simplified
        const id = categorizeTransaction(pay.ref, pay.partner_name, null, catType);
        if(id) {
             updatePayment.run(id, pay.id);
             payUpdates++;
        }
    });
    
    // Bank Movements
    const processBank = db.prepare(`SELECT id, ref, partner_name, amount FROM bank_movements WHERE category_id IS NULL`).all();
    const updateBank = db.prepare(`UPDATE bank_movements SET category_id = ? WHERE id = ?`);
    let bUpdates = 0;
    
    processBank.forEach(b => {
        const catType = b.amount >= 0 ? 'Entrata' : 'Uscita'; 
        const id = categorizeTransaction(b.ref, b.partner_name, null, catType);
        if(id) {
             updateBank.run(id, b.id);
             bUpdates++;
        }
    });

    console.log(`✅ Auto-categorization ran: ${invUpdates} invoices, ${payUpdates} payments, ${bUpdates} bank tx updated.`);
};
