# Automata

A Machinations-inspired game economy designer. Build visual diagrams of resource flows, simulate them step-by-step, and balance your game's internal economy before writing code.

## Features

- **Visual diagram editor** — drag-and-drop canvas with Sources, Pools, Drains, Converters, Gates, and Traders
- **Resource flow connections** — labeled edges with configurable flow rates
- **Step-based simulation** — play, pause, step-through, and inspect pool values over time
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
2. Deploy — works immediately in localStorage mode (no env vars required)

### Enable Convex on Vercel (optional)

1. Run `npx convex dev` locally and create a Convex project
2. In the [Convex dashboard](https://dashboard.convex.dev) → Settings → Deploy Keys, create a **Production Deploy Key**
3. In Vercel → Project → Settings → Environment Variables, add:
   - `CONVEX_DEPLOY_KEY` — the production deploy key from Convex
   - `NEXT_PUBLIC_CONVEX_URL` — your production Convex URL (e.g. `https://your-deployment.convex.cloud`)
4. Redeploy — the build will run `convex deploy` automatically when the key is present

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
