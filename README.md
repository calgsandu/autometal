# Nadin Auto

Internal CRM and public catalog for an auto parts business in Moldova. Covers the daily work of the shop: stock, sales, purchasing, documents and finance.

**Live:** [nadin-auto.netlify.app](https://nadin-auto.netlify.app)

## What it does

- Products with brands, models, types and vehicle compatibility, in Romanian and Russian
- Stock across multiple warehouses, transfers, inventory counts, out-of-stock and to-order lists
- Sales, returns, goods receipts from suppliers, proforma invoices
- Clients, suppliers and supplier debts
- Finance: expenses, cash and bank accounts, VAT, end-of-day closing, month locking, weighted average cost
- Reports and statistics computed in SQL, Excel export
- Price labels with PDF printing
- e-Factura integration with the Moldovan tax service (SOAP)
- Staff accounts with roles, approvals and TOTP two-factor authentication
- Command palette (Ctrl+K) for searching parts and jumping between sections; light and dark theme

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Database | Neon Postgres, Prisma 7 |
| Auth | Neon Auth, TOTP 2FA |
| Documents | PDFKit, SheetJS |
| Styling | Tailwind CSS v4 |
| Hosting | Netlify |

## Getting started

```bash
cp .env.example .env   # fill in the required values
pnpm install
pnpm prisma:generate
pnpm db:push
pnpm dev
```

All environment variables are documented in `.env.example`.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the dev server over HTTPS |
| `pnpm build` | Production build |
| `pnpm test` | Run the test suite |
| `pnpm import:products` | Import products from a price list |
| `pnpm staff:bootstrap` | Create the initial staff accounts |
