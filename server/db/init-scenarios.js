// Initialize Base Scenario
export const initBaseScenario = (db) => {
    const count = db.prepare('SELECT COUNT(*) as c FROM scenarios WHERE is_base = 1').get();
    if (count && count.c === 0) {
        db.prepare('INSERT INTO scenarios (name, is_base, modifications_json, created_at, updated_at) VALUES (\'Scenario Base (Dati Reali)\', 1, \'[]\', datetime(\'now\'), datetime(\'now\'))').run();
        console.log('✅ Base scenario populated.');
    }
};
