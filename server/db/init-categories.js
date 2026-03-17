// Import statement at top, then append initial data loader in database.js
const initDefaultCategories = (db) => {
    // Check if table exists and is empty
    const count = db.prepare('SELECT COUNT(*) as c FROM categories').get();
    if (count.c > 0) return; // already populated
  
    const defaultOut = [
      { name: 'Materie Prime', color: '#E74C3C' },
      { name: 'Packaging', color: '#E67E22' },
      { name: 'Logistica/Trasporti', color: '#F39C12' },
      { name: 'Personale', color: '#8E44AD' },
      { name: 'Marketing/Fiere', color: '#2980B9' },
      { name: 'Utenze', color: '#16A085' },
      { name: 'Affitti', color: '#27AE60' },
      { name: 'Tasse/Contributi', color: '#C0392B' },
      { name: 'Consulenze', color: '#D35400' },
      { name: 'Macchinari/Attrezzature', color: '#BDC3C7' }
    ];
  
    const defaultIn = [
      { name: 'Vendite Italia B2B', color: '#2ECC71' },
      { name: 'Vendite Export', color: '#27AE60' },
      { name: 'Vendite E-commerce Shopify', color: '#3498DB' },
      { name: 'Vendite Marketplace Amazon', color: '#F1C40F' },
      { name: 'Vendite Marketplace eBay', color: '#E67E22' },
      { name: 'Vendite Marketplace Kaufland', color: '#E74C3C' }
    ];
  
    const insert = db.prepare(`INSERT INTO categories (name, type, color, rules_json) VALUES (?, ?, ?, ?)`);
    
    // Add non categorizzato
    insert.run('Non Categorizzato', 'Uscita', '#BDC3C7', '[]');
    insert.run('Non Categorizzato', 'Entrata', '#BDC3C7', '[]');
    
    // Uscite
    defaultOut.forEach(c => insert.run(c.name, 'Uscita', c.color, '[]'));
    // Entrate
    defaultIn.forEach(c => insert.run(c.name, 'Entrata', c.color, '[]'));
    
    console.log('✅ Default categories populated.');
  };
  
  export default initDefaultCategories;
