import type {
  FieldZone,
  FlagRushConfig,
  MatchStatsDelta,
  TeamSide,
} from './types.js';

export type FoulSeverity = 'minor' | 'major' | 'gross_major';

export type BurnMode = 'normal' | 'concede' | 'snatch';

export type FlagRushPhase =
  | 'pre_match'
  | 'live_inning'
  | 'paused'
  | 'pit_break'
  | 'match_over';

export interface InningLogEntry {
  inningNumber: number;
  isOt: boolean;
  otPairIndex: number; // 0 for regulation, 1..N for OT pairs
  offense: TeamSide;
  defense: TeamSide;
  outcome:
    | 'wall_hang'
    | 'snatch'
    | 'concede'
    | 'time_cap'
    | 'bank_expired'
    | 'dogso_award';
  zoneReached: FieldZone;
  pointsScored: number;
  elapsedSeconds: number;
  minBurnApplied: boolean;
  extraPenaltyApplied: number; // +20s concede or +15s snatch turnover
  foulClockDelta: number; // positive = burned extra, negative = credited back
  totalBankBurned: number;
  bankRemainingAfter: number;
  note?: string;
}

export interface FoulLogEntry {
  inningNumber: number;
  team: TeamSide;
  role: 'offense' | 'defense';
  severity: FoulSeverity;
  bodyPulls: number;
  clockEffectSeconds: number;
  awardedPoints: number;
  nullifiedObjective: boolean;
  description: string;
  timestampSeconds: number;
}

export interface OtHalfResult {
  offense: TeamSide;
  points: number;
  elapsedSeconds: number;
  outcome: InningLogEntry['outcome'];
}

export interface FlagRushState {
  config: FlagRushConfig;
  phase: FlagRushPhase;
  prePausePhase: 'live_inning' | 'pit_break' | null;
  inningNumber: number;
  isOt: boolean;
  otPairIndex: number;
  otFirstOffense: TeamSide;
  otCurrentHalf: OtHalfResult | null;
  otPreviousHalf: OtHalfResult | null;
  offense: TeamSide;
  /** Farthest zone reached cleanly by the carried flag in the live inning (0..3) */
  currentZone: FieldZone;
  score: Record<TeamSide, number>;
  /** Remaining offensive clock bank in seconds (regulation) */
  bankSeconds: Record<TeamSide, number>;
  /** Elapsed active seconds in the current inning */
  inningElapsedSeconds: number;
  /** Live seconds remaining in current inning (respects roundCap and bankSeconds) */
  inningCapRemaining: number;
  /** Live pit-break countdown between innings */
  pitBreakRemaining: number;
  /** Pending NXL body pulls queued for current inning */
  pendingBodyPulls: Record<TeamSide, number>;
  /** Foul clock adjustments accumulated during the current inning (+ burns extra, - credits back) */
  currentInningFoulDelta: number;
  /** Total elapsed wall-time of active play + breaks */
  totalElapsedSeconds: number;
  winner: TeamSide | null;
  winReason: string | null;
  innings: InningLogEntry[];
  fouls: FoulLogEntry[];
  eventSummary: string[];
  stats: MatchStatsDelta;
}

export const NXL_FOUL_RULES: Record<
  FoulSeverity,
  {
    label: string;
    bodyPulls: number;
    offenseClockPenaltyS: number;
    defenseClockCreditS: number;
    ejection: boolean;
  }
> = {
  minor: {
    label: 'Minor (1-for-1)',
    bodyPulls: 1,
    offenseClockPenaltyS: 15,
    defenseClockCreditS: 10,
    ejection: false,
  },
  major: {
    label: 'Major (2-for-1)',
    bodyPulls: 2,
    offenseClockPenaltyS: 30,
    defenseClockCreditS: 20,
    ejection: false,
  },
  gross_major: {
    label: 'Gross Major (3-for-1 + Eject)',
    bodyPulls: 3,
    offenseClockPenaltyS: 45,
    defenseClockCreditS: 30,
    ejection: true,
  },
};

export function oppositeSide(side: TeamSide): TeamSide {
  return side === 'A' ? 'B' : 'A';
}

export function roundTenths(n: number): number {
  return Math.round(n * 10) / 10;
}

export function pointsForZone(
  zone: FieldZone,
  config: Pick<FlagRushConfig, 'zone1Points' | 'zone2Points' | 'zone3Points'>
): number {
  if (zone === 1) return config.zone1Points;
  if (zone === 2) return config.zone2Points;
  if (zone === 3) return config.zone3Points;
  return 0;
}

/**
 * Core FlagRush NSL-Harmonized clock-burn calculation:
 * - Normal finish (Wall Hang / Time Cap): max(elapsed, 20s)
 * - Snatch (Defense turnover bonus):      max(elapsed, 20s) + 15s
 * - Concede (Offense towel, 0 pts):       max(elapsed, 20s) + 20s
 */
export function computeInningBurn(
  elapsedSeconds: number,
  mode: BurnMode,
  config: Pick<
    FlagRushConfig,
    'roundMinBurnSeconds' | 'concedePenaltySeconds' | 'snatchBurnPenaltySeconds'
  >,
  foulClockDelta = 0
): {
  baseBurn: number;
  minBurnApplied: boolean;
  extraPenaltyApplied: number;
  totalBurn: number;
} {
  const safeElapsed = Math.max(0, roundTenths(elapsedSeconds));
  const minBurnApplied = safeElapsed < config.roundMinBurnSeconds;
  const baseBurn = Math.max(safeElapsed, config.roundMinBurnSeconds);
  const extraPenaltyApplied =
    mode === 'concede'
      ? config.concedePenaltySeconds
      : mode === 'snatch'
        ? config.snatchBurnPenaltySeconds
        : 0;
  const totalBurn = Math.max(
    0,
    roundTenths(baseBurn + extraPenaltyApplied + foulClockDelta)
  );
  return { baseBurn, minBurnApplied, extraPenaltyApplied, totalBurn };
}

export function createFlagRushState(
  config: FlagRushConfig,
  startingOffense: TeamSide = 'A'
): FlagRushState {
  const cfg: FlagRushConfig = {
    ...config,
    teamSize: Math.max(3, Math.min(7, Math.round(config.teamSize))),
  };
  return {
    config: cfg,
    phase: 'pre_match',
    prePausePhase: null,
    inningNumber: 1,
    isOt: false,
    otPairIndex: 0,
    otFirstOffense: startingOffense,
    otCurrentHalf: null,
    otPreviousHalf: null,
    offense: startingOffense,
    currentZone: 0,
    score: { A: 0, B: 0 },
    bankSeconds: { A: cfg.bankSeconds, B: cfg.bankSeconds },
    inningElapsedSeconds: 0,
    inningCapRemaining: Math.min(cfg.roundCapSeconds, cfg.bankSeconds),
    pitBreakRemaining: cfg.pitBreakSeconds,
    pendingBodyPulls: { A: 0, B: 0 },
    currentInningFoulDelta: 0,
    totalElapsedSeconds: 0,
    winner: null,
    winReason: null,
    innings: [],
    fouls: [],
    eventSummary: [
      `FlagRush ${cfg.teamSize}v${cfg.teamSize} · Bank ${formatClock(cfg.bankSeconds)} · Zones 1/2/3 + Hang ${cfg.wallHangPoints} · Snatch +${cfg.snatchBurnPenaltySeconds}s · Concede +${cfg.concedePenaltySeconds}s`,
    ],
    stats: {
      teamA: {
        offensiveSeconds: 0,
        offensivePoints: 0,
        defensiveSecondsHeld: 0,
        defensivePointsAllowed: 0,
        wallHangs: 0,
        snatches: 0,
        zonePoints: 0,
        concessions: 0,
        fouls: 0,
      },
      teamB: {
        offensiveSeconds: 0,
        offensivePoints: 0,
        defensiveSecondsHeld: 0,
        defensivePointsAllowed: 0,
        wallHangs: 0,
        snatches: 0,
        zonePoints: 0,
        concessions: 0,
        fouls: 0,
      },
    },
  };
}

export function formatClock(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const whole = Math.floor(clamped + 0.0001);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatClockPrecise(seconds: number): string {
  const clamped = Math.max(0, roundTenths(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.round((clamped - Math.floor(clamped)) * 10);
  if (tenths === 10) {
    return formatClockPrecise(Math.ceil(clamped));
  }
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

function teamStatsKey(side: TeamSide): 'teamA' | 'teamB' {
  return side === 'A' ? 'teamA' : 'teamB';
}

function cloneState(state: FlagRushState): FlagRushState {
  return {
    ...state,
    score: { ...state.score },
    bankSeconds: { ...state.bankSeconds },
    pendingBodyPulls: { ...state.pendingBodyPulls },
    innings: [...state.innings],
    fouls: [...state.fouls],
    eventSummary: [...state.eventSummary],
    stats: {
      teamA: { ...state.stats.teamA },
      teamB: { ...state.stats.teamB },
    },
  };
}

function getEffectiveInningCap(state: FlagRushState, offense: TeamSide): number {
  if (state.isOt) {
    return state.config.otInningCapSeconds;
  }
  return Math.min(state.config.roundCapSeconds, state.bankSeconds[offense]);
}

function finalizeInning(
  rawState: FlagRushState,
  outcome: InningLogEntry['outcome'],
  pointsScored: number,
  zoneReached: FieldZone,
  note?: string
): FlagRushState {
  const state = cloneState(rawState);
  const offense = state.offense;
  const defense = oppositeSide(offense);
  const elapsed = roundTenths(state.inningElapsedSeconds);

  const burnMode: BurnMode =
    outcome === 'concede'
      ? 'concede'
      : outcome === 'snatch'
        ? 'snatch'
        : 'normal';

  let totalBankBurned = elapsed;
  let minBurnApplied = false;
  let extraPenaltyApplied = 0;

  if (!state.isOt) {
    if (outcome === 'bank_expired') {
      totalBankBurned = state.bankSeconds[offense];
    } else {
      const burn = computeInningBurn(
        elapsed,
        burnMode,
        state.config,
        state.currentInningFoulDelta
      );
      totalBankBurned = burn.totalBurn;
      minBurnApplied = burn.minBurnApplied;
      extraPenaltyApplied = burn.extraPenaltyApplied;
    }
    state.bankSeconds[offense] = Math.max(
      0,
      roundTenths(state.bankSeconds[offense] - totalBankBurned)
    );
  }

  state.score[offense] += pointsScored;

  // Record telemetry
  const offStats = state.stats[teamStatsKey(offense)];
  const defStats = state.stats[teamStatsKey(defense)];
  offStats.offensiveSeconds = roundTenths(offStats.offensiveSeconds + elapsed);
  offStats.offensivePoints += pointsScored;
  defStats.defensiveSecondsHeld = roundTenths(defStats.defensiveSecondsHeld + elapsed);
  defStats.defensivePointsAllowed += pointsScored;

  if (outcome === 'wall_hang' || outcome === 'dogso_award') {
    offStats.wallHangs += 1;
  } else {
    offStats.zonePoints += pointsScored;
  }
  if (outcome === 'snatch') {
    defStats.snatches += 1;
  }
  if (outcome === 'concede') {
    offStats.concessions += 1;
  }

  state.innings.push({
    inningNumber: state.inningNumber,
    isOt: state.isOt,
    otPairIndex: state.otPairIndex,
    offense,
    defense,
    outcome,
    zoneReached,
    pointsScored,
    elapsedSeconds: elapsed,
    minBurnApplied,
    extraPenaltyApplied,
    foulClockDelta: state.currentInningFoulDelta,
    totalBankBurned,
    bankRemainingAfter: state.isOt
      ? state.config.otInningCapSeconds
      : state.bankSeconds[offense],
    note,
  });

  const tag = state.isOt ? `OT${state.otPairIndex}` : `Inn ${state.inningNumber}`;
  const label =
    outcome === 'wall_hang'
      ? `WALL HANG (+${pointsScored})`
      : outcome === 'snatch'
        ? `SNATCH by Team ${defense} (Z${zoneReached}: +${pointsScored} to O)`
        : outcome === 'concede'
          ? 'Conceded (0 pts)'
          : outcome === 'dogso_award'
            ? `Wall Hang Award (+${pointsScored})`
            : outcome === 'bank_expired'
              ? `Bank Expired (Z${zoneReached}: +${pointsScored})`
              : `Time Cap Hold (Z${zoneReached}: +${pointsScored})`;

  state.eventSummary.push(
    state.isOt
      ? `${tag} · Team ${offense}: ${label} in ${formatClockPrecise(elapsed)}`
      : `${tag} · Team ${offense}: ${label} · ${formatClock(elapsed)} played, ${formatClock(totalBankBurned)} burned (${formatClock(state.bankSeconds[offense])} left)`
  );

  // Clear per-inning counters
  state.currentZone = 0;
  state.currentInningFoulDelta = 0;
  state.inningElapsedSeconds = 0;
  state.pendingBodyPulls[offense] = 0;
  state.pendingBodyPulls[defense] = 0;

  // Extra Innings OT logic
  if (state.isOt) {
    const half: OtHalfResult = {
      offense,
      points: pointsScored,
      elapsedSeconds: elapsed,
      outcome,
    };

    if (!state.otPreviousHalf) {
      state.otPreviousHalf = half;
      state.offense = defense;
      state.inningNumber += 1;
      state.phase = 'pit_break';
      state.pitBreakRemaining = state.config.pitBreakSeconds;
      state.inningCapRemaining = state.config.otInningCapSeconds;
      return state;
    }

    const first = state.otPreviousHalf;
    const second = half;
    state.otPreviousHalf = null;

    if (first.points !== second.points) {
      const winner = first.points > second.points ? first.offense : second.offense;
      state.winner = winner;
      state.phase = 'match_over';
      state.winReason = `Won OT Pair ${state.otPairIndex} on points (${first.points}–${second.points})`;
      state.eventSummary.push(`FINAL: Team ${winner} wins — ${state.winReason}`);
      return state;
    }

    if (first.points > 0 && Math.abs(first.elapsedSeconds - second.elapsedSeconds) >= 0.05) {
      const winner =
        first.elapsedSeconds < second.elapsedSeconds ? first.offense : second.offense;
      const winTime = Math.min(first.elapsedSeconds, second.elapsedSeconds);
      const loseTime = Math.max(first.elapsedSeconds, second.elapsedSeconds);
      state.winner = winner;
      state.phase = 'match_over';
      state.winReason = `Fastest OT win (${first.points} pts in ${formatClockPrecise(winTime)} vs ${formatClockPrecise(loseTime)})`;
      state.eventSummary.push(`FINAL: Team ${winner} wins — ${state.winReason}`);
      return state;
    }

    state.otPairIndex += 1;
    state.otFirstOffense = oppositeSide(state.otFirstOffense);
    state.offense = state.otFirstOffense;
    state.inningNumber += 1;
    state.phase = 'pit_break';
    state.pitBreakRemaining = state.config.pitBreakSeconds;
    state.inningCapRemaining = state.config.otInningCapSeconds;
    state.eventSummary.push(
      `OT Pair ${state.otPairIndex - 1} tied — advancing to Extra Innings OT Pair ${state.otPairIndex}`
    );
    return state;
  }

  // Regulation checks
  const aBank = state.bankSeconds.A;
  const bBank = state.bankSeconds.B;
  const aScore = state.score.A;
  const bScore = state.score.B;

  if (state.config.endMode === 'race_to') {
    if (aScore >= state.config.targetPoints && aScore > bScore) {
      state.winner = 'A';
      state.phase = 'match_over';
      state.winReason = `Reached target score ${state.config.targetPoints} (${aScore}–${bScore})`;
      state.eventSummary.push(`FINAL: Team A wins — ${state.winReason}`);
      return state;
    }
    if (bScore >= state.config.targetPoints && bScore > aScore) {
      state.winner = 'B';
      state.phase = 'match_over';
      state.winReason = `Reached target score ${state.config.targetPoints} (${bScore}–${aScore})`;
      state.eventSummary.push(`FINAL: Team B wins — ${state.winReason}`);
      return state;
    }
  }

  if (aBank <= 0 && aScore < bScore) {
    state.winner = 'B';
    state.phase = 'match_over';
    state.winReason = `Team A ran out of clock trailing (${bScore}–${aScore})`;
    state.eventSummary.push(`FINAL: Team B wins — ${state.winReason}`);
    return state;
  }
  if (bBank <= 0 && bScore < aScore) {
    state.winner = 'A';
    state.phase = 'match_over';
    state.winReason = `Team B ran out of clock trailing (${aScore}–${bScore})`;
    state.eventSummary.push(`FINAL: Team A wins — ${state.winReason}`);
    return state;
  }

  if (aBank <= 0 && bBank <= 0) {
    if (aScore !== bScore) {
      const winner: TeamSide = aScore > bScore ? 'A' : 'B';
      state.winner = winner;
      state.phase = 'match_over';
      state.winReason = `Higher score at bank exhaustion (${aScore}–${bScore})`;
      state.eventSummary.push(`FINAL: Team ${winner} wins — ${state.winReason}`);
      return state;
    }
    state.isOt = true;
    state.otPairIndex = 1;
    state.otFirstOffense = oppositeSide(offense);
    state.offense = state.otFirstOffense;
    state.otPreviousHalf = null;
    state.inningNumber += 1;
    state.phase = 'pit_break';
    state.pitBreakRemaining = state.config.pitBreakSeconds;
    state.inningCapRemaining = state.config.otInningCapSeconds;
    state.eventSummary.push(
      `Tied ${aScore}–${bScore} at bank exhaustion — entering Extra Innings OT Pair 1 (Fastest Wins)`
    );
    return state;
  }

  // Next offensive team (consecutive offense if opponent is at 0:00)
  const preferredNext = oppositeSide(offense);
  let nextOffense: TeamSide = preferredNext;
  if (state.bankSeconds[preferredNext] <= 0 && state.bankSeconds[offense] > 0) {
    nextOffense = offense;
    state.eventSummary.push(
      `Team ${preferredNext} bank at 0:00 — Team ${offense} stays on Offense after ${state.config.pitBreakSeconds}s pit break`
    );
  }

  state.offense = nextOffense;
  state.inningNumber += 1;
  state.phase = 'pit_break';
  state.pitBreakRemaining = state.config.pitBreakSeconds;
  state.inningCapRemaining = getEffectiveInningCap(state, nextOffense);
  return state;
}

export type FlagRushAction =
  | { type: 'START_INNING' }
  | { type: 'SKIP_PIT_BREAK' }
  | { type: 'TICK'; dtSeconds: number }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'SET_ZONE'; zone: FieldZone }
  | { type: 'WALL_HANG' }
  | { type: 'SNATCH'; zone?: FieldZone; byWallTag?: boolean }
  | { type: 'CONCEDE' }
  | { type: 'FORCE_TIME_CAP'; zone?: FieldZone }
  | {
      type: 'NXL_FOUL';
      team: TeamSide;
      severity: FoulSeverity;
      nullifyObjective?: boolean;
      goalLineAwardHang?: boolean;
      description?: string;
    };

export function reduceFlagRush(
  state: FlagRushState,
  action: FlagRushAction
): FlagRushState {
  if (state.phase === 'match_over') return state;

  switch (action.type) {
    case 'START_INNING': {
      if (state.phase !== 'pre_match' && state.phase !== 'pit_break') return state;
      const next = cloneState(state);
      next.phase = 'live_inning';
      next.prePausePhase = null;
      next.inningElapsedSeconds = 0;
      next.inningCapRemaining = getEffectiveInningCap(next, next.offense);
      next.currentZone = 0;
      next.currentInningFoulDelta = 0;
      return next;
    }

    case 'SKIP_PIT_BREAK': {
      if (state.phase !== 'pit_break') return state;
      const next = cloneState(state);
      next.pitBreakRemaining = 0;
      next.phase = 'live_inning';
      next.inningElapsedSeconds = 0;
      next.inningCapRemaining = getEffectiveInningCap(next, next.offense);
      next.currentZone = 0;
      return next;
    }

    case 'PAUSE': {
      if (state.phase !== 'live_inning' && state.phase !== 'pit_break') return state;
      const next = cloneState(state);
      next.prePausePhase = state.phase;
      next.phase = 'paused';
      return next;
    }

    case 'RESUME': {
      if (state.phase !== 'paused' || !state.prePausePhase) return state;
      const next = cloneState(state);
      next.phase = state.prePausePhase;
      next.prePausePhase = null;
      return next;
    }

    case 'SET_ZONE': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      const next = cloneState(state);
      next.currentZone = action.zone;
      return next;
    }

    case 'TICK': {
      const dt = Math.max(0, action.dtSeconds);
      if (dt === 0) return state;

      if (state.phase === 'pit_break') {
        const next = cloneState(state);
        next.pitBreakRemaining = Math.max(0, roundTenths(next.pitBreakRemaining - dt));
        next.totalElapsedSeconds = roundTenths(next.totalElapsedSeconds + dt);
        return next;
      }

      if (state.phase !== 'live_inning') return state;

      const next = cloneState(state);
      const effectiveCap = getEffectiveInningCap(next, next.offense);
      const updatedElapsed = roundTenths(next.inningElapsedSeconds + dt);
      next.totalElapsedSeconds = roundTenths(next.totalElapsedSeconds + dt);

      if (updatedElapsed >= effectiveCap) {
        next.inningElapsedSeconds = effectiveCap;
        next.inningCapRemaining = 0;
        const isBankExpiry =
          !next.isOt && next.bankSeconds[next.offense] <= next.config.roundCapSeconds;
        const pts = pointsForZone(next.currentZone, next.config);
        return finalizeInning(
          next,
          isBankExpiry ? 'bank_expired' : 'time_cap',
          pts,
          next.currentZone
        );
      }

      next.inningElapsedSeconds = updatedElapsed;
      next.inningCapRemaining = Math.max(0, roundTenths(effectiveCap - updatedElapsed));
      return next;
    }

    case 'WALL_HANG': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      // Wall Hang overwrites zone points with wallHangPoints (default 10)
      return finalizeInning(
        state,
        'wall_hang',
        state.config.wallHangPoints,
        3
      );
    }

    case 'SNATCH': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      const zone = action.zone ?? state.currentZone;
      const pts = pointsForZone(zone, state.config);
      return finalizeInning(
        state,
        'snatch',
        pts,
        zone,
        action.byWallTag ? 'Breakout wall snatch' : 'Flag snatch'
      );
    }

    case 'CONCEDE': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      // Conceding awards 0 zone points (prevents bad-break zone farming)
      return finalizeInning(state, 'concede', 0, 0);
    }

    case 'FORCE_TIME_CAP': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      const zone = action.zone ?? state.currentZone;
      const pts = pointsForZone(zone, state.config);
      const isBankExpiry =
        !state.isOt && state.inningElapsedSeconds >= state.bankSeconds[state.offense];
      return finalizeInning(
        state,
        isBankExpiry ? 'bank_expired' : 'time_cap',
        pts,
        zone
      );
    }

    case 'NXL_FOUL': {
      const rule = NXL_FOUL_RULES[action.severity];
      const next = cloneState(state);
      const role: 'offense' | 'defense' =
        action.team === next.offense ? 'offense' : 'defense';

      const clockEffectSeconds =
        role === 'offense' ? rule.offenseClockPenaltyS : -rule.defenseClockCreditS;

      next.pendingBodyPulls[action.team] += rule.bodyPulls;
      next.stats[teamStatsKey(action.team)].fouls += 1;

      if (!next.isOt) {
        next.currentInningFoulDelta = roundTenths(
          next.currentInningFoulDelta + clockEffectSeconds
        );
      }

      const desc =
        action.description ??
        `NXL ${rule.label} on Team ${action.team} (${role.toUpperCase()})`;

      next.fouls.push({
        inningNumber: next.inningNumber,
        team: action.team,
        role,
        severity: action.severity,
        bodyPulls: rule.bodyPulls,
        clockEffectSeconds: next.isOt ? 0 : clockEffectSeconds,
        awardedPoints: action.goalLineAwardHang ? next.config.wallHangPoints : 0,
        nullifiedObjective: Boolean(action.nullifyObjective),
        description: desc,
        timestampSeconds: next.totalElapsedSeconds,
      });

      const clockNote = next.isOt
        ? 'OT body pull only'
        : clockEffectSeconds > 0
          ? `+${clockEffectSeconds}s burned on O bank`
          : `${clockEffectSeconds}s credited back to O bank`;

      next.eventSummary.push(
        `FOUL (Inn ${next.inningNumber}) · ${desc} · ${clockNote}`
      );

      if (action.goalLineAwardHang && role === 'defense') {
        return finalizeInning(
          next,
          'dogso_award',
          next.config.wallHangPoints,
          3,
          desc
        );
      }

      return next;
    }

    default:
      return state;
  }
}

export function previewConcedeBurn(state: FlagRushState): number {
  if (state.isOt) return roundTenths(state.inningElapsedSeconds);
  const burn = computeInningBurn(
    state.inningElapsedSeconds,
    'concede',
    state.config,
    state.currentInningFoulDelta
  );
  return Math.min(state.bankSeconds[state.offense], burn.totalBurn);
}

export function previewSnatchBurn(state: FlagRushState): number {
  if (state.isOt) return roundTenths(state.inningElapsedSeconds);
  const burn = computeInningBurn(
    state.inningElapsedSeconds,
    'snatch',
    state.config,
    state.currentInningFoulDelta
  );
  return Math.min(state.bankSeconds[state.offense], burn.totalBurn);
}
