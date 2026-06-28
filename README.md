# 🏠 Universal Realtor

A stark **black & white idle game** in the spirit of *Universal Paperclips*. You are a real estate agent — but you don't stop at houses. You start by flipping a beat-up **RV** and climb a nested "Russian-doll" ladder all the way up to selling entire **universes**.

> RV → Tiny Home → House → Apartment Block → Skyscraper → Neighborhood → Town → City → Megacity → Island → Continent → Planet → Moon & Asteroids → Solar System → Galaxy → Universe

Each tier contains the ones below it, and you sell to ever-grander buyers — from weekend drifters to **cosmic entities**.

---

## ▸ How to play

1. **Buy low, sell high.** Buy a property cheap, then **SELL** it for more. That's the loop.
2. Owning properties also pays **passive income** every second, so a smart agent keeps an inventory *and* flips the surplus.
3. **AUTO-BUY + AUTO-SELL** — every property has two switches so the whole loop runs hands-free.
   - The **RV's switches unlock the moment you own one** (your first hands-off automation — flip both on and stop tapping entirely).
   - Every higher tier unlocks its switches once you've owned **10** of it.
   - Auto-buy is smart: it only buys while it's still profitable to flip and keeps a cash cushion, so it won't starve your higher tiers.
4. **UPGRADES** multiply your income and sale values (and make auto-sell faster).
5. **RECORDS** tracks milestones, each granting a permanent income bonus.
6. **EMPIRE** is prestige: once you're worth **$1B**, *liquidate* everything for **Deeds**. Each deed permanently gives **+20% income and +20% sale value**, forever — so every restart is faster and richer.

### Built to be easy on the hands
- **Automation-first.** Auto-buy and auto-sell unlock within seconds; you never have to spam-tap.
- **Hold-to-buy / hold-to-sell.** Press and hold a button to repeat it instead of tapping over and over.
- **Large buttons** mode and **haptic** toggle in Settings.
- **Offline earnings** — the business keeps running while the app is closed (up to 12h).

### What makes it pull you in
- **Sell streaks.** Every sale (manual *or* auto) builds a streak that multiplies your cash up to **3×**. It decays in 6 seconds — but auto-sell keeps it warm, so leaving the game running *is* the optimal play.
- **Hot-market events.** Random pop-ups (bidding wars, all-cash buyers, foreclosures) appear every minute or two. One optional tap = a big burst of cash *and* a streak spike. Pure surprise reward.
- **Live numbers.** The cash counter pulses, gains float up sized by how big they are, and big sales kick a screen shake + flash.
- **Always a next goal.** A bar up top always shows the nearest thing you're about to unlock — next property, next upgrade, or next milestone — so there's always something seconds away.
- **News ticker.** Rolling headlines about your growing empire, from "bulk RV lot clears" to "cosmic entity inquires about universe availability."
- **Milestone stamps.** Hitting a milestone slaps a celebratory stamp on the screen.

All effects are black & white, and **Screen effects** and **Hot market events** can be toggled off in Settings if you want it calmer.

---

## ▸ Put it on your Android phone (free, via GitHub Pages)

1. Create a new GitHub repository (e.g. `universal-realtor`).
2. Upload **everything in this folder** (keep the `icons/` folder as a folder).
3. Repo → **Settings → Pages**.
4. **Source: Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
5. Wait ~1 minute. You'll get a URL like `https://YOURNAME.github.io/universal-realtor/`.
6. Open that URL in **Chrome on your phone**.
7. **⋮ menu → Add to Home screen / Install app.**
8. It now launches fullscreen like a native app, runs offline, and saves your progress.

> HTTPS is required for install + offline. GitHub Pages is HTTPS by default, so you're set.

---

## ▸ Run locally (optional)

A service worker means you should serve it, not open the file directly:

```bash
python3 -m http.server 8000
# visit http://localhost:8000
```

---

## ▸ Files

| File | Purpose |
|------|---------|
| `index.html` | Layout / shell |
| `style.css` | The black & white theme (dark by default; an "Invert (light mode)" toggle flips it) |
| `game.js` | Entire game engine |
| `manifest.json` | Makes it installable |
| `sw.js` | Offline support |
| `icons/` | App icons |

---

## ▸ Tweaking it

Open `game.js`:
- `TIERS` — the property ladder (costs, income, sale price, buyers). Add more tiers above Universe if you like.
- `UPGRADES` — one-time multipliers.
- `MILES` — milestones and their bonuses.
- `deedsOnLiquidate()` — prestige reward curve.
- `autoInterval()` — base auto-sell speed.

Go build a cosmic property empire. 🌌
