import { describe, expect, it } from 'vitest';
import {
  applyMatchResult,
  createSeededRating,
  generateBalancedTeams,
  getRulesetById,
  type AppaDivision,
  type Player,
} from '../src/index.js';

function makePlayer(
  id: string,
  division: AppaDivision,
  opts: Partial<Player> = {}
): Player {
  return {
    id,
    displayName: id,
    callsign: id,
    appaDivision: division,
    appaVerified: division !== 'REC' && division !== 'RENTAL',
    primaryPosition: 'Flex',
    lookingForSquad: false,
    ready: true,
    lastPlayedRound: 0,
    gamesToday: 0,
    ratings: {
      'flagrush-5v5': createSeededRating(division, division !== 'REC'),
    },
    ...opts,
  };
}

describe('OpenPit Ruleset-Independent Matchmaker', () => {
  it('balances mixed APPA divisions close to 50/50 using OpenSkill', () => {
    const players: Player[] = [
      makePlayer('p1', 'D2'),
      makePlayer('p2', 'D2'),
      makePlayer('p3', 'D4'),
      makePlayer('p4', 'D4'),
      makePlayer('p5', 'D5'),
      makePlayer('p6', 'D5'),
      makePlayer('p7', 'REC'),
      makePlayer('p8', 'REC'),
      makePlayer('p9', 'RENTAL'),
      makePlayer('p10', 'RENTAL'),
    ];
    const ruleset = getRulesetById('flagrush-5v5');
    const result = generateBalancedTeams(players, ruleset);

    expect(result.teamA).toHaveLength(5);
    expect(result.teamB).toHaveLength(5);
    expect(result.bench).toHaveLength(0);
    expect(Math.abs(result.predictedWinA - 0.5)).toBeLessThan(0.05);
    expect(result.balanceScore).toBeGreaterThanOrEqual(90);
  });

  it('keeps duo/party members on the same team', () => {
    const players: Player[] = [
      makePlayer('a1', 'D3', { partyId: 'duo-1' }),
      makePlayer('a2', 'D5', { partyId: 'duo-1' }),
      makePlayer('p3', 'D4'),
      makePlayer('p4', 'D4'),
      makePlayer('p5', 'REC'),
      makePlayer('p6', 'REC'),
    ];
    const ruleset = getRulesetById('mech-3v3');
    const result = generateBalancedTeams(players, ruleset);

    const aIds = result.teamA.map((p) => p.id);
    const bIds = result.teamB.map((p) => p.id);
    const sameSide =
      (aIds.includes('a1') && aIds.includes('a2')) ||
      (bIds.includes('a1') && bIds.includes('a2'));
    expect(sameSide).toBe(true);
    expect(result.partyIntegrityOk).toBe(true);
  });

  it('rotates bench fairly so players with fewer games play first', () => {
    const players: Player[] = [
      makePlayer('sat1', 'D4', { gamesToday: 0, lastPlayedRound: 0 }),
      makePlayer('sat2', 'D4', { gamesToday: 0, lastPlayedRound: 0 }),
      makePlayer('p3', 'D4', { gamesToday: 2, lastPlayedRound: 2 }),
      makePlayer('p4', 'D4', { gamesToday: 2, lastPlayedRound: 2 }),
      makePlayer('p5', 'D4', { gamesToday: 2, lastPlayedRound: 2 }),
      makePlayer('p6', 'D4', { gamesToday: 2, lastPlayedRound: 2 }),
      makePlayer('p7', 'D4', { gamesToday: 3, lastPlayedRound: 3 }),
      makePlayer('p8', 'D4', { gamesToday: 3, lastPlayedRound: 3 }),
    ];
    const ruleset = getRulesetById('mech-3v3');
    const result = generateBalancedTeams(players, ruleset);

    const activeIds = [...result.teamA, ...result.teamB].map((p) => p.id);
    const benchIds = result.bench.map((p) => p.id);
    expect(activeIds).toContain('sat1');
    expect(activeIds).toContain('sat2');
    expect(benchIds).toContain('p7');
    expect(benchIds).toContain('p8');
  });

  it('updates OpenSkill MMR and keeps buckets independent across rulesets', () => {
    const players: Player[] = [
      makePlayer('p1', 'D4'),
      makePlayer('p2', 'D5'),
      makePlayer('p3', 'D4'),
      makePlayer('p4', 'D5'),
    ];
    const ruleset = getRulesetById('xball-5v5');
    const before = createSeededRating('D4', true).mmr;
    const { updatedPlayers, matchRecord } = applyMatchResult(players, {
      matchId: 'm1',
      fieldId: 'f1',
      ruleset,
      teamAIds: ['p1', 'p2'],
      teamBIds: ['p3', 'p4'],
      scoreA: 5,
      scoreB: 3,
      winner: 'A',
      durationSeconds: 300,
      roundCounter: 1,
    });

    const p1 = updatedPlayers.find((p) => p.id === 'p1')!;
    const p3 = updatedPlayers.find((p) => p.id === 'p3')!;
    expect(p1.ratings['xball-5v5'].mmr).toBeGreaterThan(before);
    expect(p3.ratings['xball-5v5'].wins).toBe(0);
    expect(p3.ratings['xball-5v5'].losses).toBe(1);
    expect(matchRecord.ratingBucket).toBe('xball-5v5');
    // Unrelated ladder bucket untouched
    expect(p1.ratings['flagrush-5v5'].matchesPlayed).toBe(0);
  });
});
