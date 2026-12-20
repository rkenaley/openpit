# FlagRush Paintball v1.1 — Formalized Ruleset Specification

> **NSL-Harmonized Asymmetric Flag Carry on a Dual Chess Clock**  
> Part of the open-source [OpenPit](README.md) initiative.

---

## 1. Core Concept

**FlagRush Paintball** fuses the proven arena territory scoring and defensive counterplay of **NSL Speedsoft** with a **dual offensive chess clock** and **standard NXL officiating**:

- **Offense starts with the flag** and carries it across marked field zones toward Defense's breakout wall.
- **Only Offense's clock bank ticks** during an inning. Defense cannot score directly — Defense wins by **holding territory**, **bleeding Offense's clock**, or pulling off an active **Snatch** (which ends the inning and burns a `+15s` turnover clock bonus off Offense's bank).
- **No Bonus Try** (keeps turnaround fast and clean for local fields and tournaments alike).
- **Standard NXL penalties** (Minor / Major / Gross) keep referee training near zero.

---

## 2. Team Sizes & Default Scaling (3v3 to 7v7)

| Team Size | Offensive Bank / Team | Inning Cap | Min Burn | Snatch Turnover | Concede Penalty | Pit Break | OT Cap |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **3v3** | `4:00` (240s) | `1:15` (75s) | `20s` | `+15s` | `+20s` | `75s` | `1:00` |
| **4v4** | `5:00` (300s) | `1:35` (95s) | `20s` | `+15s` | `+20s` | `75s` | `1:15` |
| **5v5** *(Standard)* | `6:00` (360s) | `2:00` (120s) | `20s` | `+15s` | `+20s` | `75s` | `1:30` |
| **6v6** | `7:30` (450s) | `2:15` (135s) | `20s` | `+15s` | `+20s` | `75s` | `1:45` |
| **7v7** | `9:00` (540s) | `2:30` (150s) | `20s` | `+15s` | `+20s` | `75s` | `2:00` |

All parameters are stored in versioned presets in `packages/core/src/rules-presets.ts`.

---

## 3. Flag Handling & Paintball Ergonomics (NSL-Harmonized)

To harmonize directly with NSL while keeping paintball markers 100% two-handed:

- **Clip / Streamer Flag:** Offense starts with a lightweight, high-visibility clip/wrist-loop streamer flag attached visibly (never folded, pocketed, or tucked inside gear).
- **Direct Handoff Only — No Throwing or Sliding:** Exactly like NSL, teammates may transfer the flag **only by direct handoff**. Throwing, tossing, or sliding the flag across the field is a penalty (*Flag Throw*).
- **Drop-on-Spot & One-Possession Rule:**
  - If the flag carrier is eliminated, they must drop the flag immediately on the spot (no late drop / extra steps across a zone line).
  - A live carrier may lay the flag on the ground (never on or over a bunker), but **cannot pick it up again** during that inning; another live teammate who has not dropped it may pick it up.

---

## 4. Scoring Scale (NSL-Harmonized Territory + Wall Hang)

Three marked floor lines divide the field beyond Offense's home start zone (suggested: Zone 1 at Offense's 35–40, Zone 2 past the 50, Zone 3 in Defense's red zone):

- **Home Box (Zone 0):** `0` points
- **Zone 1:** **`1` point**
- **Zone 2:** **`2` points**
- **Zone 3:** **`3` points**
- **Wall Hang (Opposing Breakout Wall):** **`10` points** — ends the inning immediately and **overwrites** zone points.
- **Concede:** **`0` points** (forfeits any zone points in that inning to prevent bad-break zone farming).

---

## 5. Defense Counterplay: The Snatch (+15s Turnover Bonus)

A live defender executes a **Snatch** by either:
1. Physically touching the flag (dropped on the ground or on a carrier), **OR**
2. Tagging Offense's starting breakout wall before Offense scores a Wall Hang.

**Effect of a Snatch:**
- Ends the inning immediately.
- Locks Offense to only the **Zone Points (`0 / 1 / 2 / 3`)** where the flag sat at the moment of the Snatch.
- **Turnover Clock Bonus:** Deducts an extra **`+15s`** off Offense's clock bank (on top of `max(elapsed, 20s)`), rewarding aggressive defensive counter-pushes without letting Defense score directly.

---

## 6. Clock-Burn Economics

```text
total_bank_burned = max(elapsed_seconds, 20) + extra_penalty + foul_clock_delta
```

Where `extra_penalty` is `0s` (Wall Hang / Time Cap), `+15s` (**Snatch** turnover), or `+20s` (**Concede**, unlimited concessions, `0` pts).

| Inning Outcome | Elapsed | Formula | Bank Burned | Points | Why It Works |
| :--- | :---: | :--- | :---: | :---: | :--- |
| Fast Wall Hang | `0:14` | `max(14, 20)` | **`0:20`** | **`+10`** | Explosive reward for clean speed, caps sub-20s spam |
| Standard Wall Hang | `0:45` | `max(45, 20)` | **`0:45`** | **`+10`** | Exact active time spent |
| Early Defensive Snatch (Z1) | `0:14` | `max(14, 20) + 15s` | **`0:35`** | `+1` | Huge defensive turnover swing |
| Late Defensive Snatch (Z2) | `0:32` | `max(32, 20) + 15s` | **`0:47`** | `+2` | Cuts off a 10-pt hang + taxes Offense's bank |
| Bad-Break Concede | `0:06` | `max(6, 20) + 20s` | **`0:40`** | `0` | Kills free breakout rerolls & zone farming |
| Late 1v4 Towel Concede | `0:35` | `max(35, 20) + 20s` | **`0:55`** | `0` | Saves `65s` vs. getting bled to the `2:00` cap |

---

## 7. Match End Modes

- **Bank Exhaustion (Default):** Alternating Offense/Defense with a mandatory `75s` pit break between innings. If a team hits `0:00` while strictly behind, match ends immediately. If a team hits `0:00` while ahead or tied and the opponent still has bank left, the opponent takes **consecutive offensive innings** (separated by `75s` pit breaks) until they overtake or hit `0:00`.
- **Race-to-X with Chess Clocks (e.g., Race to 25):** First team to reach `targetPoints` wins immediately. If a team's bank hits `0:00` first, they stop scoring while the opponent plays remaining bank time to pass them.

---

## 8. NXL Penalty Structure Mapped to Clock Economics

Existing NXL referee calls transfer directly:

| NXL Severity | Body Pull | If Offense Fouls | If Defense Fouls |
| :--- | :---: | :--- | :--- |
| **Minor** | `1-for-1` | `+15s` burned on O bank | `-10s` credited back to O bank |
| **Major** | `2-for-1` | `+30s` burned on O bank | `-20s` credited back to O bank |
| **Gross Major** | `3-for-1` + Eject | `+45s` burned on O bank | `-30s` credited back to O bank |

- **Ref checks pause the active clock.**
- **Flag Throw / Late Flag Drop:** Penalized under Minor/Major NXL structure; illegal advancement does not count toward zone points.
- **Goal-Line Denial Clause:** If Defense commits a flagrant Major/Gross foul specifically denying an imminent clean Wall Hang, referees may award the `10`-point Wall Hang directly.

---

## 9. Extra Innings Overtime (**Fastest OT Wins**)

No 1v1 Bonus Try. If tied when both banks reach `0:00`:
1. Play **paired extra innings** (each team gets 1 offensive inning capped at `otInningCapSeconds`).
2. Higher points scored in the OT pair wins immediately (e.g., Wall Hang `10` beats Zone 3 `3`).
3. **Tiebreaker — Fastest OT Wins:** If both teams score the **same positive points**, the team with the **lower elapsed offensive time** (to `0.1s`) wins immediately.
4. If both teams score `0` (or tie identically to `0.1s`), advance to the next paired OT inning with alternating first-offense order.
