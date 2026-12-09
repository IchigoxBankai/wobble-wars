# Wobble Wars

**Wobble Wars** is a 3D isometric multiplayer physics party game built for mobile and desktop browsers. Control a squishy jelly Wobble on a floating circular arena, build momentum, charge your dash, dodge chaotic arena events, and knock friends off the edge to be the last Wobble standing!

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, Zustand, Socket.IO Client
- **Backend:** Node.js, TypeScript, Express, Socket.IO, `@dimforge/rapier3d-compat` (authoritative 60Hz 3D physics), Zod
- **Shared:** Monorepo `@wobble-wars/shared` package with types, game constants, socket events, and Zod schemas

## Project Structure

```text
wobble-wars/
  shared/   # Shared constants, types, socket events, and Zod validation schemas
  server/   # Express + Socket.IO server & authoritative Rapier3D physics simulation
  client/   # React Three Fiber 3D game client, mobile touch controls & Web Audio SFX
  render.yaml
```

## Local Setup

### Prerequisites

- Node.js >= 20 (tested on Node 24)
- npm >= 10

### Installation

```bash
npm install
```

### Environment Variables

Create `.env` files from the provided examples if you want custom values:

- **Backend (`server/.env`):**
  ```env
  PORT=10000
  CLIENT_ORIGIN=http://localhost:5173
  NODE_ENV=development
  ```
- **Frontend (`client/.env`):**
  ```env
  VITE_SERVER_URL=http://localhost:10000
  ```

### Development Commands

Run shared watcher, backend server, and Vite frontend together:

```bash
npm run dev
```

Or run them individually:

```bash
npm run build:shared
npm run dev:server
npm run dev:client
```

Open `http://localhost:5173` in two or more browser tabs/devices to play together locally.

### Build, Typecheck, Lint & Test

```bash
npm run build
npm run typecheck
npm run lint
npm run test
```

## Controls

- **Desktop:** `WASD` or `Arrow Keys` to move, hold `Spacebar` to charge dash and release to launch.
- **Mobile:** Left-thumb virtual joystick to move, hold and release the right-side `DASH` button to charge and launch.

## Deployment

### 1. Deploy Backend on Render

1. Push this repository to GitHub.
2. In Render, create a **New Web Service** (or use the included `render.yaml` Blueprint):
   - **Root Directory:** `.` (monorepo root)
   - **Build Command:** `npm install && npm run build:server`
   - **Start Command:** `npm run start --workspace=server`
   - **Health Check Path:** `/health`
3. Set Environment Variables on Render:
   - `NODE_ENV=production`
   - `PORT=10000`
   - `CLIENT_ORIGIN=https://YOUR-FRONTEND.vercel.app` (supports comma-separated origins if using preview domains)
4. Note the deployed Render URL (e.g. `https://wobble-wars-server.onrender.com`).

### 2. Deploy Frontend on Vercel

1. In Vercel, import the same GitHub repository.
2. Leave **Root Directory** as `.` (the root `vercel.json` already sets `installCommand`, `buildCommand: npm run build:client`, `outputDirectory: client/dist`, and SPA rewrites).
3. Set Environment Variable on Vercel:
   - `VITE_SERVER_URL=https://YOUR-BACKEND.onrender.com`
4. Redeploy Vercel after updating `CLIENT_ORIGIN` on Render with your exact Vercel production URL.

## Troubleshooting

- **Client shows "Offline" or cannot join room:** Verify `VITE_SERVER_URL` matches your Render backend URL (with `https://`) and `CLIENT_ORIGIN` on Render matches your exact Vercel URL (without trailing slash).
- **Render cold start:** On Render's free tier, the first connection after inactivity may take 20–40 seconds while the container wakes up.
- **Mobile browser scrolling during touch:** Keep `viewport` meta and `touch-action: none` intact; the game prevents scroll gestures during gameplay automatically.
