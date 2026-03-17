---
name: treasury-project
description: Rules and context for building the CasaFolino Treasury Management App
---

# CasaFolino Treasury App — Project Rules

## Tech Stack (NON NEGOZIABILE)
- Frontend: React 18 con Vite, Tailwind CSS, Recharts per grafici
- Backend: Node.js con Express
- Database: SQLite con better-sqlite3
- Integrazione ERP: Odoo 18 Enterprise via XML-RPC (libreria xmlrpc)
- Lingua UI: Italiano
- Formato importi: italiano (1.234,56 €)
- Formato date: GG/MM/AAAA

## Struttura progetto
casafolino-treasury/
├── client/          # React frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── utils/
│   │   └── App.jsx
│   └── index.html
├── server/          # Node.js backend (Express)
│   ├── routes/
│   ├── services/
│   ├── db/
│   └── index.js
├── package.json
└── README.md

## Design System
- Palette: olive green (#5C6B4F) accent, beige (#F5F0EB) background, charcoal (#2D2D2D) testo, rosso (#C0392B) alert, verde (#27AE60) positivo, giallo (#F39C12) warning
- Font: Inter (importa da Google Fonts)
- Bordi arrotondati: 8px
- Ombre: shadow-sm per card, shadow-md per modali
- Sidebar a sinistra fissa, contenuto principale a destra
- Tutto responsive ma ottimizzato per desktop 1440px

## Regole di codice
- Commenti in italiano
- Nomi variabili in inglese (camelCase)
- Ogni componente React in un file separato
- API routes raggruppate per modulo (/api/invoices, /api/payments, /api/forecast, etc.)
- Gestione errori con try/catch ovunque
- Console.log per debug in sviluppo

## Connessione Odoo
- URL, database, username, e API key configurabili da file .env
- I modelli Odoo da sincronizzare sono: account.move, account.payment, account.bank.statement.line, res.partner, account.account, sale.order, purchase.order
- La sync deve essere schedulata (ogni 15 minuti) + attivabile manualmente da UI
- Ogni sync deve loggare: timestamp, record importati, record aggiornati, errori

## Contesto business
- CasaFolino è un'azienda agroalimentare calabrese
- Vende B2B (Odoo), B2C (Shopify), e su marketplace (Amazon, eBay, Kaufland)
- Le categorie di spesa principali sono: materie prime, packaging, logistica, personale, marketing/fiere, utenze, affitti, tasse, consulenze, macchinari
- Le categorie di ricavo sono: vendite Italia B2B, vendite export, vendite e-commerce, vendite marketplace
