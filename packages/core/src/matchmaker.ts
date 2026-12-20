import { predictWin, rate, rating } from 'openskill';
import { computeDisplayMmr, createSeededRating } from './appa.js';
import type {
  MatchRecord,
  MatchStatsDelta,
  Player,
  RatingSnapshot,
  RulesetDescriptor,
  TeamAssignment,
  TeamSide,
} from './types.js';

export function getPlayerRating(
  player: Player,
  ratingBucket: string
): RatingSnapshot {
  const existing = player.ratings[ratingBucket];
  if (existing) return existing;
  return createSeededRating(player.appaDivision, player.appaVerified);
}

export function ensurePlayerRating(
  player: Player,
  ratingBucket: string
): Player {
  if (player.ratings[ratingBucket]) return player;
  return {
    ...player,
    ratings: {
      ...player.ratings,
      [ratingBucket]: createSeededRating(player.appaDivision, player.appaVerified),
    },
  };
}

export function describeBalance(predictedWinA: number): {
  balanceScore: number;
  balanceLabel: string;
} {
  const diff = Math.abs(predictedWinA - 0.5);
  const balanceScore = Math.max(0, Math.round((1 - diff * 2) * 100));
  if (diff <= 0.03) return { balanceScore, balanceLabel: 'Dead Even' };
  if (diff <= 0.07) return { balanceScore, balanceLabel: 'Tight Match' };
  if (diff <= 0.13) return { balanceScore, balanceLabel: 'Competitive' };
  return { balanceScore, balanceLabel: 'Skill Gap' };
}

export function predictTeamWinProbability(
  teamA: Player[],
  teamB: Player[],
  ratingBucket: string
): number {
  if (teamA.length === 0 || teamB.length === 0) return 0.5;
  const rA = teamA.map((p) => {
    const rs = getPlayerRating(p, ratingBucket);
    return rating({ mu: rs.mu, sigma: rs.sigma });
  });
  const rB = teamB.map((p) => {
    const rs = getPlayerRating(p, ratingBucket);
    return rating({ mu: rs.mu, sigma: rs.sigma });
  });
  const probs = predictWin([rA, rB]);
  return Math.round(probs[0] * 1000) / 1000;
}

interface PartyGroup {
  key: string;
  members: Player[];
  priorityScore: number; // lower sits out less (longer since last played)
}

function buildPartyGroups(players: Player[]): PartyGroup[] {
  const grouped = new Map<string, Player[]>();
  for (const p of players) {
    const key = p.partyId ? `party:${p.partyId}` : `solo:${p.id}`;
    const arr = grouped.get(key) ?? [];
    arr.push(p);
    grouped.set(key, arr);
  }
  const groups: PartyGroup[] = [];
  for (const [key, members] of grouped.entries()) {
    // Fair bench rotation: prioritize players who sat out longest / played fewest games today
    const avgLastPlayed =
      members.reduce((sum, m) => sum + m.lastPlayedRound, 0) / members.length;
    const avgGames =
      members.reduce((sum, m) => sum + m.gamesToday, 0) / members.length;
    groups.push({
      key,
      members,
      priorityScore: avgGames * 10 + avgLastPlayed,
    });
  }
  return groups;
}

/**
 * Generates balanced teams from the ready-up queue using OpenSkill
 * win-probability optimization, keeping duos/parties together and
 * rotating the bench fairly so nobody sits back-to-back.
 *
 * Completely ruleset-independent: only reads ruleset.teamSize & allowUneven.
 */
export function generateBalancedTeams(
  allPlayers: Player[],
  ruleset: RulesetDescriptor,
  options: { seedJitter?: number } = {}
): TeamAssignment {
  const readyPlayers = allPlayers.filter((p) => p.ready);
  const bucket = ruleset.ratingBucket;

  if (readyPlayers.length < 2) {
    return {
      rulesetId: ruleset.id,
      teamA: readyPlayers.slice(0, 1),
      teamB: readyPlayers.slice(1, 2),
      bench: [],
      predictedWinA: 0.5,
      balanceScore: 100,
      balanceLabel: 'Need Players',
      partyIntegrityOk: true,
      note: 'At least 2 ready players are needed to generate teams.',
    };
  }

  // Sort ready pool by fair rotation priority (lowest gamesToday / oldest lastPlayed first)
  const ordered = [...readyPlayers].sort((a, b) => {
    if (a.gamesToday !== b.gamesToday) return a.gamesToday - b.gamesToday;
    if (a.lastPlayedRound !== b.lastPlayedRound) {
      return a.lastPlayedRound - b.lastPlayedRound;
    }
    return a.id.localeCompare(b.id);
  });

  // Decide active match capacity
  const maxTotal = ruleset.allowUneven
    ? Math.min(ordered.length, ruleset.maxTeamSize * 2)
    : Math.min(
        ruleset.teamSize * 2,
        Math.floor(ordered.length / 2) * 2
      );

  const activePool = ordered.slice(0, maxTotal);
  const bench = ordered.slice(maxTotal);

  const targetA = Math.ceil(activePool.length / 2);
  const targetB = activePool.length - targetA;

  const groups = buildPartyGroups(activePool);
  // Check if any single party exceeds team size
  const partyIntegrityOk = groups.every((g) => g.members.length <= targetA);

  let bestA: Player[] = [];
  let bestB: Player[] = [];
  let bestDiff = Number.POSITIVE_INFINITY;
  let bestWinA = 0.5;

  const evaluateCandidate = (candA: Player[], candB: Player[]) => {
    const winA = predictTeamWinProbability(candA, candB, bucket);
    // Optional tiny jitter so user can tap "Re-roll Split" to see near-tied alternatives
    const jitter = options.seedJitter
      ? Math.sin(
          (candA.map((p) => p.id).join(',').length + options.seedJitter) * 12.9898
        ) * 0.015
      : 0;
    const diff = Math.abs(winA - 0.5 + jitter);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestA = candA;
      bestB = candB;
      bestWinA = winA;
    }
  };

  if (partyIntegrityOk && groups.length <= 16) {
    // Exact backtracking search when pool is local-field size (<= 16 groups)
    const sortedGroups = [...groups].sort(
      (a, b) => b.members.length - a.members.length
    );
    const curA: Player[] = [];
    const curB: Player[] = [];
    let checks = 0;
    const maxChecks = 1500;

    const dfs = (idx: number) => {
      if (checks >= maxChecks) return;
      if (idx === sortedGroups.length) {
        if (curA.length === targetA && curB.length === targetB) {
          checks += 1;
          evaluateCandidate([...curA], [...curB]);
        }
        return;
      }
      const g = sortedGroups[idx];
      if (curA.length + g.members.length <= targetA) {
        curA.push(...g.members);
        dfs(idx + 1);
        curA.splice(curA.length - g.members.length, g.members.length);
      }
      // Symmetry break on first group
      if (idx > 0 && curB.length + g.members.length <= targetB) {
        curB.push(...g.members);
        dfs(idx + 1);
        curB.splice(curB.length - g.members.length, g.members.length);
      }
    };
    dfs(0);
  }

  // Fallback greedy snake-draft if exact search couldn't satisfy an oversized party
  if (bestA.length === 0 || bestB.length === 0) {
    const bySkill = [...activePool].sort((a, b) => {
      const ra = getPlayerRating(a, bucket);
      const rb = getPlayerRating(b, bucket);
      return rb.mu - ra.mu;
    });
    const candA: Player[] = [];
    const candB: Player[] = [];
    for (const p of bySkill) {
      if (candA.length < targetA && candA.length <= candB.length) {
        candA.push(p);
      } else if (candB.length < targetB) {
        candB.push(p);
      } else {
        candA.push(p);
      }
    }
    bestA = candA;
    bestB = candB;
    bestWinA = predictTeamWinProbability(bestA, bestB, bucket);
  }

  const { balanceScore, balanceLabel } = describeBalance(bestWinA);

  let note: string | undefined;
  if (!ruleset.allowUneven && activePool.length < ruleset.teamSize * 2) {
    const actualSize = Math.floor(activePool.length / 2);
    note = `Only ${readyPlayers.length} ready — auto-scaled to ${actualSize}v${actualSize} for this round.`;
  } else if (!partyIntegrityOk) {
    note = 'A party was larger than one team, so it was split cleanly by skill.';
  }

  return {
    rulesetId: ruleset.id,
    teamA: bestA,
    teamB: bestB,
    bench,
    predictedWinA: bestWinA,
    balanceScore,
    balanceLabel,
    partyIntegrityOk,
    note,
  };
}

export interface RecordMatchInput {
  matchId: string;
  fieldId: string;
  ruleset: RulesetDescriptor;
  teamAIds: string[];
  teamBIds: string[];
  scoreA: number;
  scoreB: number;
  winner: TeamSide | 'TIE';
  durationSeconds: number;
  roundCounter: number;
  otPairsPlayed?: number;
  winReason?: string;
  flagRushStats?: MatchStatsDelta;
  eventsSummary?: string[];
}

/**
 * Applies OpenSkill rating updates for a completed match and returns updated
 * players plus an immutable MatchRecord ready for the append-only ledger.
 */
export function applyMatchResult(
  players: Player[],
  input: RecordMatchInput
): { updatedPlayers: Player[]; matchRecord: MatchRecord } {
  const bucket = input.ruleset.ratingBucket;
  const byId = new Map(players.map((p) => [p.id, ensurePlayerRating(p, bucket)]));

  const teamA = input.teamAIds
    .map((id) => byId.get(id))
    .filter((p): p is Player => Boolean(p));
  const teamB = input.teamBIds
    .map((id) => byId.get(id))
    .filter((p): p is Player => Boolean(p));

  const predictedWinA = predictTeamWinProbability(teamA, teamB, bucket);

  const rA = teamA.map((p) => {
    const rs = getPlayerRating(p, bucket);
    return rating({ mu: rs.mu, sigma: rs.sigma });
  });
  const rB = teamB.map((p) => {
    const rs = getPlayerRating(p, bucket);
    return rating({ mu: rs.mu, sigma: rs.sigma });
  });

  const ranks =
    input.winner === 'A' ? [1, 2] : input.winner === 'B' ? [2, 1] : [1, 1];
  const [newA, newB] = rate([rA, rB], { rank: ranks });

  const mmrDeltas: Record<string, number> = {};

  const applySide = (
    team: Player[],
    newRatings: Array<{ mu: number; sigma: number }>,
    side: TeamSide
  ) => {
    const isWin = input.winner === side;
    const isTie = input.winner === 'TIE';
    const sideStats = input.flagRushStats
      ? side === 'A'
        ? input.flagRushStats.teamA
        : input.flagRushStats.teamB
      : undefined;

    team.forEach((p, idx) => {
      const prev = getPlayerRating(p, bucket);
      const updatedR = newRatings[idx];
      const nextMmr = computeDisplayMmr(updatedR.mu, updatedR.sigma);
      mmrDeltas[p.id] = nextMmr - prev.mmr;

      const nextStreak = isTie
        ? 0
        : isWin
          ? prev.streak >= 0
            ? prev.streak + 1
            : 1
          : prev.streak <= 0
            ? prev.streak - 1
            : -1;

      const nextSnapshot: RatingSnapshot = {
        ...prev,
        mu: updatedR.mu,
        sigma: updatedR.sigma,
        mmr: nextMmr,
        wins: prev.wins + (isWin ? 1 : 0),
        losses: prev.losses + (!isWin && !isTie ? 1 : 0),
        ties: prev.ties + (isTie ? 1 : 0),
        streak: nextStreak,
        matchesPlayed: prev.matchesPlayed + 1,
        offensiveSeconds: prev.offensiveSeconds + (sideStats?.offensiveSeconds ?? 0),
        offensivePoints: prev.offensivePoints + (sideStats?.offensivePoints ?? 0),
        defensiveSecondsHeld:
          prev.defensiveSecondsHeld + (sideStats?.defensiveSecondsHeld ?? 0),
        defensivePointsAllowed:
          prev.defensivePointsAllowed + (sideStats?.defensivePointsAllowed ?? 0),
        wallHangs: prev.wallHangs + (sideStats?.wallHangs ?? 0),
        snatches: prev.snatches + (sideStats?.snatches ?? 0),
        zonePoints: prev.zonePoints + (sideStats?.zonePoints ?? 0),
        concessions: prev.concessions + (sideStats?.concessions ?? 0),
        foulsCommitted: prev.foulsCommitted + (sideStats?.fouls ?? 0),
      };

      byId.set(p.id, {
        ...p,
        lastPlayedRound: input.roundCounter,
        gamesToday: p.gamesToday + 1,
        ratings: {
          ...p.ratings,
          [bucket]: nextSnapshot,
        },
      });
    });
  };

  applySide(teamA, newA, 'A');
  applySide(teamB, newB, 'B');

  const matchRecord: MatchRecord = {
    id: input.matchId,
    timestamp: new Date().toISOString(),
    fieldId: input.fieldId,
    rulesetId: input.ruleset.id,
    ratingBucket: bucket,
    teamAIds: [...input.teamAIds],
    teamBIds: [...input.teamBIds],
    scoreA: input.scoreA,
    scoreB: input.scoreB,
    winner: input.winner,
    predictedWinA,
    durationSeconds: input.durationSeconds,
    otPairsPlayed: input.otPairsPlayed,
    winReason: input.winReason,
    flagRushStats: input.flagRushStats,
    mmrDeltas,
    eventsSummary: input.eventsSummary,
  };

  return {
    updatedPlayers: players.map((p) => byId.get(p.id) ?? p),
    matchRecord,
  };
}

/** Computes best teammate chemistry pairs from the append-only match ledger. */
export function computeTeammateChemistry(
  playerId: string,
  matches: MatchRecord[],
  players: Player[]
): Array<{ partner: Player; games: number; wins: number; winRate: number }> {
  const counts = new Map<string, { games: number; wins: number }>();
  for (const m of matches) {
    const inA = m.teamAIds.includes(playerId);
    const inB = m.teamBIds.includes(playerId);
    if (!inA && !inB) continue;
    const allies = inA ? m.teamAIds : m.teamBIds;
    const won = (inA && m.winner === 'A') || (inB && m.winner === 'B');
    for (const aid of allies) {
      if (aid === playerId) continue;
      const cur = counts.get(aid) ?? { games: 0, wins: 0 };
      cur.games += 1;
      if (won) cur.wins += 1;
      counts.set(aid, cur);
    }
  }
  const byId = new Map(players.map((p) => [p.id, p]));
  return [...counts.entries()]
    .map(([id, c]) => {
      const partner = byId.get(id);
      if (!partner) return null;
      return {
        partner,
        games: c.games,
        wins: c.wins,
        winRate: Math.round((c.wins / c.games) * 100),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate);
}
