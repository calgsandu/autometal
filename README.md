# Autometal

Public catalogue and back office for a car body parts shop in Chișinău, Moldova. The shop uses it for stock, sales, supplier orders, documents and reports.

**Live:** [autometal.md](https://autometal.md) (the catalogue is public, the back office is for staff)

![Catalogue home page: a rusty van where each damaged area can be clicked to see the matching part](docs/screenshots/catalog-home.webp)

## The catalogue

Customers rarely know a part's name or code. They pick the car, click where it has rusted and see the parts that fit. Everything is available in Romanian and Russian.

![Model page for a Mercedes-Benz Sprinter](docs/screenshots/catalog-model.webp)

## The back office

The interface is in Romanian. The clients, staff, prices and quantities below are invented.

| Today: sales, approvals, debts | Products and stock |
|---|---|
| ![Dashboard for the current day](docs/screenshots/crm-today.webp) | ![Product list with stock and prices](docs/screenshots/crm-products.webp) |
| **Statistics** | **Proforma invoices** |
| ![Revenue and profit charts](docs/screenshots/crm-statistics.webp) | ![Proforma invoices with their payment status](docs/screenshots/crm-proforma.webp) |

- Stock in several warehouses, transfers, inventory counts, restock and reorder lists
- Sales, returns, goods receipts, supplier orders, proforma invoices
- Clients and suppliers with balances and payment history
- Day closing, VAT register, statistics, Excel and PDF export, printed price labels
- Staff roles, approvals for employee operations, audit log

## The hard parts

**Two people selling the last part.** Stock is decremented with a conditional `UPDATE … WHERE quantity >= n` inside the transaction, so the second sale fails with a clear message and stock never goes below zero. Document numbers are assigned under Postgres advisory locks. See [`stock-mutations.ts`](src/lib/operations/stock-mutations.ts).

**A save that times out after it succeeded.** Forms send an idempotency key backed by a unique constraint. Retrying returns the document that was already saved instead of creating a second one. See [`idempotency.ts`](src/lib/operations/idempotency.ts).

**Two-factor sign-in.** TOTP is required for staff. Secrets are encrypted with AES-256-GCM, and attempts are limited per account and per IP address. See [`two-factor/`](src/lib/auth/two-factor).

**Search that understands how people type.** "golf 4", "Golf IV" and "гольф 4" lead to the same car, with or without diacritics. See [`search.ts`](src/lib/vitrina/search.ts).

**Photos without a photo studio.** Staff take a picture on the phone and the background is removed in the browser, by an ONNX model running in a Web Worker. No photo is sent to an outside service for this. See [`cutout.worker.ts`](src/app/catalog/cutout.worker.ts).

**The Moldovan e-Factura service.** Proforma invoices are turned into the XML format the tax service expects, with a SOAP client for sending them. See [`e-factura/`](src/lib/e-factura).

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Database | Neon Postgres, Prisma 7 |
| Auth | Neon Auth, TOTP |
| Interface | Tailwind CSS 4, GSAP, Three.js, Recharts |
| Documents | PDFKit, SheetJS |
| Hosting | Netlify |

Catalogue pages are statically generated and refreshed in the background. Back office pages are rendered on request.

## Running it locally

```bash
cp .env.example .env   # fill in the values
pnpm install
pnpm prisma:generate
pnpm db:push           # creates the tables: use an empty database
pnpm dev
```

`pnpm test` runs the tests and `pnpm lint` checks the code. The variables are described in [`.env.example`](.env.example).
