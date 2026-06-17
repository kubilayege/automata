# Automata

A Machinations-inspired game economy designer. Build visual diagrams of resource flows, simulate them step-by-step, and balance your game's internal economy before writing code.

## Features

- **Visual diagram editor** — drag-and-drop canvas with Sources, Pools, Drains, Converters, Gates, and Traders
- **Resource flow connections** — labeled edges with configurable flow rates
- **Step-based simulation** — play, pause, step-through, and inspect pool values over time
- **Simulation charts** — a dockable bottom panel that tracks pool/trader values as the simulation plays, with a scrubbable timeline and CSV/PNG export
- **Tracked Nodes** — pick which nodes to chart and see live Mean / Median / Min / Max stats and the value at the current step
- **Saved runs** — snapshot a run and reload it later for comparison (stored in Convex, or localStorage offline)
- **Properties panel** — edit node labels, resource types, activation modes, capacities, and conversion ratios
- **Cloud persistence** — projects and diagrams stored in Convex
- **Local fallback** — works offline with localStorage when Convex isn't configured

## Node Types

| Node | Purpose |
|------|---------|
| **Source** | Generates resources into the economy |
| **Pool** | Stores and accumulates resources |
| **Drain** | Removes resources from the economy |
| **Converter** | Transforms one resource into another |
| **Gate** | Distributes resources probabilistically |
| **Trader** | Exchanges resources between pools |

## Quick Start

```bash
npm install
```

### Local development (no backend)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Projects are saved to localStorage.

### With Convex (recommended)

1. Create a [Convex](https://convex.dev) account and project
2. Run the dev server:

```bash
npx convex dev
```

This will prompt you to log in, create a project, and write `NEXT_PUBLIC_CONVEX_URL` to `.env.local`.

3. In a second terminal:

```bash
npm run dev
```

## Deploy to Vercel

1. Push to GitHub and import in [Vercel](https://vercel.com)
2. Deploy Convex to production: `npx convex deploy -y`
3. Create a production deploy key: `npx convex deployment token create vercel-prod --prod`
4. In Vercel → Settings → Environment Variables (Production), add:
   - `CONVEX_DEPLOY_KEY` — the deploy key from step 3
   - `NEXT_PUBLIC_CONVEX_URL` — your production Convex URL (e.g. `https://flippant-loris-864.eu-west-1.convex.cloud`)
5. Redeploy — builds run `convex deploy` and bake in the prod URL automatically

### Dev vs Prod

| Environment | Convex deployment | How |
|-------------|-------------------|-----|
| Local dev | `sincere-barracuda-36` (dev) | `npx convex dev` writes `.env.local` |
| Vercel production | `flippant-loris-864` (prod) | Env vars above |

Local development and production use **separate databases**. Create projects on each independently.

## Tech Stack

- **Next.js 16** — App Router, React 19
- **Convex** — real-time backend and persistence
- **React Flow** — node-based diagram editor
- **Tailwind CSS 4** — styling
- **Vercel** — deployment

## Project Structure

```
src/
  app/                  # Next.js routes
  components/
    dashboard/          # Project list
    editor/             # Diagram canvas, nodes, simulation
    ui/                 # Shared UI primitives
  lib/
    simulation/         # Economy simulation engine
    types.ts            # Shared types
convex/
  schema.ts             # Database schema
  projects.ts           # Project CRUD
  diagrams.ts           # Diagram persistence
```
