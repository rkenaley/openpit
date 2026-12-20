# FlagRush Paintball v1.0 — Formalized Ruleset Specification

> **Asymmetric Offense / Defense Paintball on a Dual Chess Clock**  
> Part of the open-source [OpenPit](README.md) initiative.

---

## 1. Core Concept

Instead of a single shared countdown clock over a symmetric Team Deathmatch, **FlagRush** gives **each team its own offensive time bank**.

- Only the **Offensive** team's clock runs during an inning.
- The **Defensive** team cannot score — their reward is **denying points and burning Offense's clock**.
- Time becomes a scarce, strategic resource: **Points per Second** replaces pure kill-em-all grinding.
- **No extra hardware required**: plays on standard inflatable bunkers with a center flag/buzzer and any phone/tablet running OpenPit.

---

## 2. Team Sizes & Default Scaling (3v3 to 7v7)

| Team Size | Offensive Bank / Team | Inning Cap | Min Burn | Concede Penalty | Pit Break | OT Inning Cap |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **3v3** | `4:00` (240s) | `1:15` (75s) | `20s` | `+20s` | `75s` | `1:00` (60s) |
| **4v4** | `5:00` (300s) | `1:35` (95s) | `20s` | `+20s` | `75s` | `1:15` (75s) |
| **5v5** *(Standard)* | `6:00` (360s) | `2:00` (120s) | `20s` | `+20s` | `75s` | `1:30` (90s) |
| **6v6** | `7:30` (450s) | `2:15` (135s) | `20s` | `+20s` | `75s` | `1:45` (105s) |
| **7v7** | `9:00` (540s) | `2:30` (150s) | `20s` | `+20s` | `75s` | `2:00` (120s) |

All parameters are stored in versioned JSON presets inside `packages/core/src/rules-presets.ts` so playtest data can tune values without breaking historical ladders.

---

## 3. Scoring Objectives

- **Center Flag Pull (`+1` point):** Clean offensive player reaches and pulls the center objective (placed at or slightly on Defense's side of the 50). Default v1: ends the inning immediately (`flagEndsInning: true`).
- **Endline Cross (`+2` points):** Any clean offensive player crosses Defense's back endline / start station. Ends the inning immediately.
- **No-Goal / Time Cap Hold (`0` points):** Defense prevents Offense from scoring before the per-inning cap expires.

*Optional variant toggle:* `flagEndsInning: false` allows a single player or teammate to grab the flag **and** cross the endline in the same inning for `3` total points.

---

## 4. Clock-Burn Economics (Killing the Breakout-Reroll Exploit)

To stop Offense from conceding immediately for free after a bad breakout (`t = 6s`), every regulation inning uses:

```text
total_bank_burned = max(elapsed_seconds, 20) + (is_concede ? 20 : 0) + foul_clock_delta
```

- **Unlimited concessions allowed** (no hard cap to track).
- **Mandatory minimum burn:** `20s` per completed inning.
- **Concession penalty:** `+20s` added on top of `max(elapsed, 20s)`.

| Scenario | Elapsed Time | Bank Burned | Why It Works |
| :--- | :---: | :---: | :--- |
| Fast legit flag rush (`+1`) | `0:14` | **`0:20`** | Rewards fast offense (`3.0 pts/min`) without absurd 8s spam rushes |
| Normal objective score | `0:45` | **`0:45`** | Exact active time spent |
| Bad-break concede | `0:06` | **`0:40`** | Hurts *worse* than giving up a fast flag — kills free rerolls |
| Tactical late 1v4 towel | `0:35` | **`0:55`** | Saves `65s` vs. getting bled to the `2:00` cap |

---

## 5. Match End Modes

### A. Bank Exhaustion (Default — Pure Chess Clock)
- Play alternates Offense/Defense with a configurable `pitBreakSeconds` rest (default `75s`) between innings.
- **Early Win:** If a team's bank reaches `0:00` and they are **strictly behind**, the match ends immediately.
- **Consecutive Offensive Innings:** If Team A's bank reaches `0:00` while **ahead or tied** and Team B still has time left, **Team B takes consecutive offensive innings** (each separated by the `pitBreakSeconds` rest) until Team B overtakes Team A or hits `0:00`.
- When both banks hit `0:00`, higher score wins. Ties enter **Extra Innings OT**.

### B. Race-to-X with Chess Clocks
- First team to reach `targetPoints` (e.g., `7`) wins immediately.
- If a team's bank hits `0:00` before reaching `targetPoints`, they cannot score again; the opponent plays remaining bank time to pass them.

---

## 6. NXL Fouls Mapped to Clock Economics

Existing NXL referee training transfers directly:

| NXL Severity | Body Pull | If Offense Fouls | If Defense Fouls |
| :--- | :---: | :--- | :--- |
| **Minor** | `1-for-1` | `+15s` burned on O bank | `-10s` credited back to O bank |
| **Major** | `2-for-1` | `+30s` burned on O bank | `-20s` credited back to O bank |
| **Gross Major** | `3-for-1` + Eject | `+45s` burned on O bank | `-30s` credited back to O bank |

- **Ref checks pause the active clock** so slow adjudication never penalizes Offense.
- **Objective Nullification:** Any flag pull or endline cross made by an offending (dirty) player is voided.
- **Goal-Line Denial Clause:** If Defense commits a Major/Gross foul specifically to deny an imminent clean flag pull or endline cross, refs may award the point immediately.

---

## 7. Extra Innings Overtime (**Fastest OT Wins**)

If tied after both teams' banks expire:
1. Play **paired extra innings**: both teams receive one offensive turn capped at `otInningCapSeconds` (`1:30` in 5v5, `1:00` in 3v3).
2. Higher points scored in the OT pair wins immediately.
3. **Tiebreaker — Fastest OT Wins:** If both teams score the **same positive number of points** in the pair, the team with the **lower elapsed offensive time** (measured to `0.1s`) wins immediately.
4. If both teams are held to `0` points (or tie identically to `0.1s`), advance to another OT pair with alternating first-offense order.

---

## 8. Field Design Guidance

FlagRush works on existing symmetric airball layouts, **and gets dramatically better on asymmetric layouts** with deliberate longitudinal sightline blockers ("lanes/hallways"). Placing the center flag slightly toward Defense's side of the 50 prevents a single back player from locking both the flag and the far flank simultaneously, rewarding dynamic offensive adjustments after the break.
