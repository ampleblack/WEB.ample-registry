# AMPLE Registry

Seller registry, ASR management, live geo-mapping, and onboarding portal built with Next.js and Tailwind CSS.

## Getting Started

Install dependencies and start the development server using `pnpm`:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

```bash
pnpm dev     # Start development server
pnpm build   # Build for production
pnpm start   # Start production server
pnpm lint    # Run ESLint
```

## Key Routes

- `/` — Landing & QR authentication
- `/options` — Seller actions hub
- `/options/create_asr` — Create a new ASR record
- `/options/find_asr` — Search seller profiles & catalogues
- `/options/map_asr` — Capture store photos & map coordinates
- `/options/geo/coordinates` — Live GPS & OpenStreetMap view
- `/options/onboarding/[asrId]` — Seller onboarding & printable A4 dossier
- `/options/logs` — Immutable activity audit log
