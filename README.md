# VIRUS — Multiplayer Card Game

A fast, tactile multiplayer card game built with **Node.js, Express, Socket.IO**, custom illustrated SVG cards, and synthesized Web Audio sound effects. Play with 2–6 players via shareable room codes or jump straight into a match against smart AI bots.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/gdp004/virus-card-game)

## Game Rules

- **Goal:** Be the first player to have **4 different healthy organs** — **Brain, Heart, Stomach, and Bone** (vaccinated and immunized organs count as healthy).
- **Hand & Turn:** Hold 3 cards. On your turn, either **play 1 card** or **discard 1–3 cards**, then draw back up to 3.
- **Deck (64 cards):**
  - **20 Organs:** 5× Brain, 5× Heart, 5× Stomach, 5× Bone
  - **16 Viruses:** 4 per organ (1st infects, 2nd destroys; cancels a vaccine)
  - **16 Medicines:** 4 per organ (cures an infection, vaccinates a healthy organ, 2nd immunizes against viruses, theft, transplants, and contagion)
  - **12 Wild / Treatment Cards:**
    - **3× Organ Thief** — Steal a non-immunized organ you don’t already have
    - **3× Transplant** — Swap one of your non-immunized organs with a rival’s
    - **3× Contagion** — Move viruses from your infected organs onto rivals’ healthy matching organs
    - **3× Body Swap** — Swap your entire body of organs (including immunized ones) with another player

## Deploy Free (Render + Phones)

Because live multiplayer uses WebSockets (**Socket.IO**), host it on a free Node.js platform instead of static-only GitHub Pages:

1. Click **Deploy to Render** above (or go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint** and pick `gdp004/virus-card-game`).
2. Render reads [`render.yaml`](./render.yaml) automatically and launches the free Web Service (`npm start`, health check `/api/health`).
3. Share the generated `https://*.onrender.com` URL with friends — works on desktop, iOS, and Android! On mobile, you can also tap **Share → Add to Home Screen** (PWA manifest included) to play full-screen.

> *Note: Render’s free tier spins down after ~15 minutes of inactivity and wakes up in ~30–50 seconds on the first visit.*

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:3000`. To test the game engine and AI bot simulations:

```bash
npm test
```

## Project Structure

```
server/
  cards.js    # 64-card deck definition & organ state helpers
  engine.js   # Authoritative rules engine, win check & serialization
  bot.js      # Smart AI bot decision logic
  index.js    # Express + Socket.IO multiplayer room server
public/
  index.html  # App shell (Landing, Lobby, Game Table, Modals)
  css/        # Tabletop comic-lab design system, cards & FX
  js/         # Custom SVG card art, Web Audio SFX, rules modal & client
test/
  engine.test.js
render.yaml   # Free-tier Render Blueprint
Dockerfile    # Portable container config
```
