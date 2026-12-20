import { describe, expect, it } from 'vitest';
import {
  buildFlagRushConfig,
  computeInningBurn,
  createFlagRushState,
  reduceFlagRush,
} from '../src/index.js';

describe('FlagRush Paintball (NSL-Harmonized Dual Chess Clock) Engine', () => {
  it('computes 20s min burn, +15s Snatch turnover bonus, and +20s concede penalty', () => {
    const cfg = buildFlagRushConfig(5);
    // Fast legit Wall Hang at 14s => 20s burned
    expect(computeInningBurn(14, 'normal', cfg)).toMatchObject({
      minBurnApplied: true,
      extraPenaltyApplied: 0,
      totalBurn: 20,
    });
    // Normal finish at 45s => 45s burned
    expect(computeInningBurn(45, 'normal', cfg)).toMatchObject({
      minBurnApplied: false,
      extraPenaltyApplied: 0,
      totalBurn: 45,
    });
    // Snatch at 14s => max(14, 20) + 15 = 35s burned
    expect(computeInningBurn(14, 'snatch', cfg)).toMatchObject({
      minBurnApplied: true,
      extraPenaltyApplied: 15,
      totalBurn: 35,
    });
    // Late Snatch at 32s => 32 + 15 = 47s burned
    expect(computeInningBurn(32, 'snatch', cfg)).toMatchObject({
      minBurnApplied: false,
      extraPenaltyApplied: 15,
      totalBurn: 47,
    });
    // Bad-break concede at 6s => max(6, 20) + 20 = 40s burned
    expect(computeInningBurn(6, 'concede', cfg)).toMatchObject({
      minBurnApplied: true,
      extraPenaltyApplied: 20,
      totalBurn: 40,
    });
  });

  it('awards 0 zone points on Concede even if flag reached Zone 2, preventing zone farming', () => {
    let s = createFlagRushState(buildFlagRushConfig(5, { bankSeconds: 360 }), 'A');
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 6 });
    s = reduceFlagRush(s, { type: 'SET_ZONE', zone: 2 });
    s = reduceFlagRush(s, { type: 'CONCEDE' });

    expect(s.score.A).toBe(0);
    expect(s.bankSeconds.A).toBe(320); // 360 - 40
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');
  });

  it('handles Snatch with Zone points locked, +15s turnover burn, and Defense snatch stat', () => {
    let s = createFlagRushState(buildFlagRushConfig(5, { bankSeconds: 360 }), 'A');
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 30 });
    s = reduceFlagRush(s, { type: 'SET_ZONE', zone: 2 });
    s = reduceFlagRush(s, { type: 'SNATCH' });

    // Offense keeps Zone 2 (2 pts), burns 30 + 15 = 45s -> 315s left
    expect(s.score.A).toBe(2);
    expect(s.bankSeconds.A).toBe(315);
    expect(s.stats.teamB.snatches).toBe(1);
    expect(s.stats.teamA.zonePoints).toBe(2);
    expect(s.innings[0].outcome).toBe('snatch');
    expect(s.innings[0].zoneReached).toBe(2);
  });

  it('overwrites zone points with 10-pt Wall Hang and increments wallHangs', () => {
    let s = createFlagRushState(buildFlagRushConfig(5, { bankSeconds: 360 }), 'A');
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'SET_ZONE', zone: 3 });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 42 });
    s = reduceFlagRush(s, { type: 'WALL_HANG' });

    expect(s.score.A).toBe(10); // overwrites Z3 (not 13)
    expect(s.bankSeconds.A).toBe(318);
    expect(s.stats.teamA.wallHangs).toBe(1);
  });

  it('allows consecutive offensive innings when opponent bank hits 0:00 while leading', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(3, { bankSeconds: 50, roundCapSeconds: 60 }),
      'A'
    );
    // Inn 1 (A): Wall Hang (+10) in 25s -> A=10, bankA=25
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    s = reduceFlagRush(s, { type: 'WALL_HANG' });
    expect(s.score).toEqual({ A: 10, B: 0 });
    expect(s.bankSeconds.A).toBe(25);

    // Inn 2 (B): Wall Hang (+10) in 12s (min burn 20s) -> B=10, bankB=30
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 12 });
    s = reduceFlagRush(s, { type: 'WALL_HANG' });
    expect(s.score).toEqual({ A: 10, B: 10 });
    expect(s.bankSeconds.B).toBe(30);

    // Inn 3 (A): held in Zone 1 for remaining 25s -> bank expires (A=11, bankA=0)
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'SET_ZONE', zone: 1 });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    expect(s.score).toEqual({ A: 11, B: 10 });
    expect(s.bankSeconds.A).toBe(0);
    expect(s.offense).toBe('B');

    // Inn 4 (B): Snatched at 5s in Zone 1 -> B=11 (tied!), bankB = 30 - (20+15) clamped to 0?
    // Give B a clean Wall Hang? Wait: let's test consecutive offense by giving B 10s left via normal cap/hang:
    // Use Zone 1 hold? Better: test B scoring 10-pt hang? No, if B leads 20-11 with A at 0, B already wins!
    // To stay on offense consecutively, B must still be tied or trailing with bankB > 0:
    // Use Time Cap at 10s? Let's just use FORCE_TIME_CAP at 10s (min burn 20s -> bankB = 10 left, B = 11 tied!).
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'SET_ZONE', zone: 1 });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 10 });
    s = reduceFlagRush(s, { type: 'FORCE_TIME_CAP' });
    expect(s.score).toEqual({ A: 11, B: 11 });
    expect(s.bankSeconds.A).toBe(0);
    expect(s.bankSeconds.B).toBe(10);
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');
  });

  it('supports Race-to-25 end mode', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(5, { endMode: 'race_to', targetPoints: 25, bankSeconds: 360 }),
      'A'
    );
    // A: 10 + 10 + 10 = 30 (>= 25)
    for (let i = 0; i < 3; i++) {
      s = reduceFlagRush(s, { type: i === 0 ? 'START_INNING' : 'SKIP_PIT_BREAK' });
      s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
      s = reduceFlagRush(s, { type: 'WALL_HANG' });
      if (s.phase !== 'match_over') {
        s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
        s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
        s = reduceFlagRush(s, { type: 'CONCEDE' });
      }
    }
    expect(s.phase).toBe('match_over');
    expect(s.winner).toBe('A');
    expect(s.score.A).toBe(30);
  });

  it('applies NXL minor/major/gross fouls to bank economics and body pulls', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(5, { bankSeconds: 360, roundCapSeconds: 120 }),
      'A'
    );
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 30 });
    // Defense commits major foul (2-for-1, -20s credit back to O bank)
    s = reduceFlagRush(s, { type: 'NXL_FOUL', team: 'B', severity: 'major' });
    expect(s.pendingBodyPulls.B).toBe(2);
    s = reduceFlagRush(s, { type: 'WALL_HANG' });
    // 30 - 20 = 10s burned
    expect(s.bankSeconds.A).toBe(350);

    // Next inning: Offense (B) commits minor foul (+15s penalty)
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    s = reduceFlagRush(s, { type: 'NXL_FOUL', team: 'B', severity: 'minor' });
    expect(s.pendingBodyPulls.B).toBe(1);
    s = reduceFlagRush(s, { type: 'WALL_HANG' });
    // 25 + 15 = 40s burned
    expect(s.bankSeconds.B).toBe(320);
  });

  it('resolves tied Extra Innings OT with Fastest OT Wins (same positive points)', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(3, {
        bankSeconds: 20,
        roundCapSeconds: 60,
        otInningCapSeconds: 60,
      }),
      'A'
    );
    // Both teams expire 20s bank at 0-0 -> OT Pair 1
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    expect(s.isOt).toBe(true);
    expect(s.otPairIndex).toBe(1);

    // OT1 half 1: A gets Wall Hang (10 pts) in 28.4s
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 28.4 });
    s = reduceFlagRush(s, { type: 'WALL_HANG' });
    expect(s.offense).toBe('B');

    // OT1 half 2: B gets Wall Hang (10 pts) in 19.2s -> FASTEST OT WINS!
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 19.2 });
    s = reduceFlagRush(s, { type: 'WALL_HANG' });

    expect(s.phase).toBe('match_over');
    expect(s.winner).toBe('B');
    expect(s.winReason).toContain('Fastest OT win');
  });
});
