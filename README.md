# OpenPit × FlagRush Paintball

> **Free, open-source matchmaking, ready-up social hub, and dual chess-clock rules engine built to grow paintball.**  
> *MIT Licensed · $0 Forever · Zero New Hardware Required · Offline-First*

---

## Why This Exists

Walk-on and local competitive paintball suffer from three connected retention killers:
1. **Lopsided games** (tournament regulars stomping weekend players)
2. **No progression or social matchmaking loop** (unlike CS2, Valorant, or Rocket League where you just hit *Ready Up*)
3. **Unwatchable shared-clock stagnation** (stalling, snowballs, no central objective)

**OpenPit** solves #1 and #2 for *every* paintball field and *every* ruleset (X-Ball, Mech 3v3, Hyperball, Walk-On, or FlagRush Paintball).  
**FlagRush Paintball** solves #3 with an **NSL-harmonized dual chess-clock format** (clip flag carry with direct handoffs, Zones 1/2/3 + 10-pt Wall Hang, Defense Snatch with +15s turnover burn, 3v3–7v7, NXL fouls, fastest-OT wins, no Bonus Try).

---

## Working Brand Names (Easy to Rename in One File)

Edit [`packages/core/src/brand.ts`](packages/core/src/brand.ts) to rename everything across the codebase:

- **Platform (ruleset-independent hub):** **`OpenPit`** *(alternate ideas: FieldLink, ReadyUp PB, DropIn PB, Breakout)*
- **Flagship dual-clock format:** **`FlagRush Paintball`** *(fast, high-energy objective paintball on a dual chess clock)*

---

## What's Inside This Repo

```text
openpit/
├── packages/core/          # @openpit/core (TypeScript + Vitest)
│   ├── src/brand.ts        # Single source of truth for naming
│   ├── src/types.ts        # Ruleset-independent Player / Match / Ladder schema
│   ├── src/appa.ts         # APPA/PBLeagues division prior seeding + RatingSeedProvider
│   ├── src/matchmaker.ts   # OpenSkill (Plackett-Luce) balanced team maker & bench rotation
│   ├── src/rules-presets.ts# FlagRush 3v3/5v5/7v7/Race-7, X-Ball 5v5, Mech 3v3, Walk-On
│   ├── src/rules-engine.ts # Deterministic FlagRush dual chess-clock reducer
│   └── test/               # Full Vitest suite covering clock math, OT, fouls & balancing
├── apps/web/               # @openpit/web (React + Vite + offline localStorage)
│   ├── Ready-Up Lobby      # QR check-in, duo party links, APPA seed, OpenSkill balancer
│   ├── Match Runner        # Simple W/L mode (30s) + Live FlagRush Dual Chess Clock + PA Horn
│   ├── Ladder & LFG Hub    # Per-format MMR, calibration bars, squad chemistry, CSV/JSON export
│   └── Partner Pitch Deck  # Interactive 10-slide presentation built for fields & industry partners
├── RULES_FLAGRUSH.md       # Formalized FlagRush v1.0 rulebook
├── PITCH_DECK.html         # Standalone zero-dependency email/PDF deck (double-click to open)
└── LICENSE                 # MIT
```

---

## Quick Start

```powershell
cd c:\AGProj\Tabs\openpit
npm install
npm test
npm run dev
```

Then open the local URL printed by Vite (default `http://localhost:5173`).

To produce a production build:

```powershell
cd c:\AGProj\Tabs\openpit
npm run build
```

To share the **Partner Pitch Deck** without running any server, just open or attach `PITCH_DECK.html` in any browser (use `←` / `→` arrow keys and click **Print / Save PDF** to export slides).

---

## Why OpenSkill Instead of Microsoft TrueSkill?

Microsoft TrueSkill algorithms carry patent/licensing restrictions for commercial deployment. **OpenSkill** (`openskill`, MIT-licensed) is the patent-free Plackett-Luce equivalent providing the exact same `(μ, σ)` skill + uncertainty estimates, mixed-size team balancing (`predictWin`), and conservative display MMR (`μ − 3σ`).

## APPA / PBLeagues Compatibility

PBLeagues/APPA currently offers no public developer API. OpenPit **does not scrape `pbleagues.com`**:
- Players enter their optional APPA/PBLI ID & classification to seed their initial OpenSkill `(μ, σ)` prior.
- Organizers can toggle a verification badge at check-in.
- After 5–10 local matches, real win/loss history automatically dominates the seed.
- A clean `RatingSeedProvider` interface is built in for any future official partnership.

---

## Contributing & Field Pilots

We’re looking for **1–3 local paintball fields** to run 4-weekend pilots and publish real balance, pace, and retention telemetry back to the community.

**License:** MIT — free for players, fields, leagues, and manufacturers forever.
