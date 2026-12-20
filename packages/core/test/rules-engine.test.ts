import { describe, expect, it } from 'vitest';
import {
  buildFlagRushConfig,
  computeInningBurn,
  createFlagRushState,
  reduceFlagRush,
} from '../src/index.js';

describe('FlagRush Dual Chess Clock Rules Engine', () => {
  it('computes 20s minimum burn and +20s concede penalty accurately', () => {
    const cfg = buildFlagRushConfig(5);
    // Fast legit flag rush at 14s => 20s burned
    expect(computeInningBurn(14, false, cfg)).toMatchObject({
      minBurnApplied: true,
      concedePenaltyApplied: 0,
      totalBurn: 20,
    });
    // Normal win at 45s => 45s burned
    expect(computeInningBurn(45, false, cfg)).toMatchObject({
      minBurnApplied: false,
      concedePenaltyApplied: 0,
      totalBurn: 45,
    });
    // Bad-break concede at 6s => max(6, 20) + 20 = 40s burned
    expect(computeInningBurn(6, true, cfg)).toMatchObject({
      minBurnApplied: true,
      concedePenaltyApplied: 20,
      totalBurn: 40,
    });
    // Late doomed 1v4 concede at 35s => 35 + 20 = 55s burned
    expect(computeInningBurn(35, true, cfg)).toMatchObject({
      minBurnApplied: false,
      concedePenaltyApplied: 20,
      totalBurn: 55,
    });
  });

  it('prevents zero-cost breakout rerolling via concede burn & enters pit break', () => {
    let s = createFlagRushState(buildFlagRushConfig(5, { bankSeconds: 360 }), 'A');
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 6 });
    s = reduceFlagRush(s, { type: 'CONCEDE' });

    expect(s.bankSeconds.A).toBe(320); // 360 - 40
    expect(s.bankSeconds.B).toBe(360);
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');
    expect(s.innings[0].totalBankBurned).toBe(40);
  });

  it('allows consecutive offensive innings when opponent bank hits 0:00 while leading', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(3, { bankSeconds: 50, roundCapSeconds: 60 }),
      'A'
    );
    // Inn 1 (A): scores endline (+2) in 25s -> A=2, bankA=25
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    s = reduceFlagRush(s, { type: 'ENDLINE_CROSS' });
    expect(s.score).toEqual({ A: 2, B: 0 });
    expect(s.bankSeconds.A).toBe(25);
    expect(s.offense).toBe('B');

    // Inn 2 (B): scores flag (+1) in 12s (min burn 20s) -> B=1, bankB=30
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 12 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    expect(s.score).toEqual({ A: 2, B: 1 });
    expect(s.bankSeconds.B).toBe(30);
    expect(s.offense).toBe('A');

    // Inn 3 (A): held for remaining 25s -> bank expires (A=2, bankA=0)
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    expect(s.bankSeconds.A).toBe(0);
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');

    // Inn 4 (B): ties it 2-2 in 10s (min burn 20s -> bankB=10 left!)
    // Because Team A bank is at 0:00, Team B gets consecutive offense in Inn 5!
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 10 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    expect(s.score).toEqual({ A: 2, B: 2 });
    expect(s.bankSeconds.A).toBe(0);
    expect(s.bankSeconds.B).toBe(10);
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');
  });

  it('ends match immediately when trailing team runs out of bank', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(5, { bankSeconds: 40, roundCapSeconds: 60 }),
      'A'
    );
    // A scores 2 in 20s (A=2, bankA=20)
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    s = reduceFlagRush(s, { type: 'ENDLINE_CROSS' });
    // B concedes at 6s -> burns 40s (bankB=0, B=0 < A=2)
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 6 });
    s = reduceFlagRush(s, { type: 'CONCEDE' });

    expect(s.phase).toBe('match_over');
    expect(s.winner).toBe('A');
  });

  it('supports race-to-X end mode', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(5, { endMode: 'race_to', targetPoints: 3, bankSeconds: 360 }),
      'A'
    );
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    s = reduceFlagRush(s, { type: 'ENDLINE_CROSS' }); // A: 2
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    s = reduceFlagRush(s, { type: 'CONCEDE' }); // B: 0
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 18 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' }); // A: 3 -> wins!

    expect(s.phase).toBe('match_over');
    expect(s.winner).toBe('A');
    expect(s.score).toEqual({ A: 3, B: 0 });
  });

  it('applies NXL minor/major/gross fouls to bank economics and body pulls', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(5, { bankSeconds: 360, roundCapSeconds: 120 }),
      'A'
    );
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 30 });
    // Defense commits major foul (2-for-1, -20s credit to O bank)
    s = reduceFlagRush(s, { type: 'NXL_FOUL', team: 'B', severity: 'major' });
    expect(s.pendingBodyPulls.B).toBe(2);
    // Offense scores at 30s -> 30 - 20 = 10s burned!
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    expect(s.bankSeconds.A).toBe(350);

    // Next inning: Offense (B) commits minor foul (+15s penalty)
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 25 });
    s = reduceFlagRush(s, { type: 'NXL_FOUL', team: 'B', severity: 'minor' });
    expect(s.pendingBodyPulls.B).toBe(1);
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    // 25 + 15 = 40s burned
    expect(s.bankSeconds.B).toBe(320);
  });

  it('resolves tied bank exhaustion with Extra Innings OT where FASTEST OT WINS', () => {
    let s = createFlagRushState(
      buildFlagRushConfig(3, {
        bankSeconds: 20,
        roundCapSeconds: 60,
        otInningCapSeconds: 60,
      }),
      'A'
    );
    // Reg: A gets 1 pt in 20s (bank 0)
    s = reduceFlagRush(s, { type: 'START_INNING' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    // Reg: B gets 1 pt in 20s (bank 0) -> Tied 1-1 -> OT Pair 1!
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 20 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });

    expect(s.isOt).toBe(true);
    expect(s.otPairIndex).toBe(1);
    expect(s.offense).toBe('A');

    // OT1 half 1: A gets flag (1 pt) in 28.4s
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 28.4 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });
    expect(s.phase).toBe('pit_break');
    expect(s.offense).toBe('B');

    // OT1 half 2: B gets flag (1 pt) in 19.2s -> FASTEST OT WINS for Team B!
    s = reduceFlagRush(s, { type: 'SKIP_PIT_BREAK' });
    s = reduceFlagRush(s, { type: 'TICK', dtSeconds: 19.2 });
    s = reduceFlagRush(s, { type: 'FLAG_PULL' });

    expect(s.phase).toBe('match_over');
    expect(s.winner).toBe('B');
    expect(s.winReason).toContain('Fastest OT win');
  });

  it('scales cleanly for 3 through 7 players', () => {
    for (const size of [3, 4, 5, 6, 7]) {
      const cfg = buildFlagRushConfig(size);
      expect(cfg.teamSize).toBe(size);
      expect(cfg.roundMinBurnSeconds).toBe(20);
      expect(cfg.concedePenaltySeconds).toBe(20);
    }
  });
});
