import type { FlagRushConfig, MatchStatsDelta, TeamSide } from './types.js';

export type FoulSeverity = 'minor' | 'major' | 'gross_major';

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
    | 'flag_pull'
    | 'endline_cross'
    | 'flag_and_endline'
    | 'concede'
    | 'time_cap'
    | 'bank_expired'
    | 'dogso_award';
  pointsScored: number;
  elapsedSeconds: number;
  minBurnApplied: boolean;
  concedePenaltyApplied: number;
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
  clockEffectSeconds: number; // + for penalty burned on O, - for credit restored to O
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
  score: Record<TeamSide, number>;
  /** Remaining offensive clock bank in seconds (regulation) */
  bankSeconds: Record<TeamSide, number>;
  /** Elapsed active seconds in the current inning */
  inningElapsedSeconds: number;
  /** Live seconds remaining in current inning (respects roundCap and bankSeconds) */
  inningCapRemaining: number;
  /** Live pit-break countdown between innings */
  pitBreakRemaining: number;
  /** Flag has been pulled during the current inning (used when flagEndsInning=false) */
  flagPulledInInning: boolean;
  /** Pending NXL body pulls queued for current inning or next turn */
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

/**
 * Core FlagRush clock-burn calculation.
 * - Legit finish at 14s => max(14, 20) = 20s
 * - Legit finish at 45s => 45s
 * - Bad-break concede at 6s => max(6, 20) + 20 = 40s
 * - Late 1v4 concede at 35s => 35 + 20 = 55s
 */
export function computeInningBurn(
  elapsedSeconds: number,
  isConcede: boolean,
  config: Pick<FlagRushConfig, 'roundMinBurnSeconds' | 'concedePenaltySeconds'>,
  foulClockDelta = 0
): {
  baseBurn: number;
  minBurnApplied: boolean;
  concedePenaltyApplied: number;
  totalBurn: number;
} {
  const safeElapsed = Math.max(0, roundTenths(elapsedSeconds));
  const minBurnApplied = safeElapsed < config.roundMinBurnSeconds;
  const baseBurn = Math.max(safeElapsed, config.roundMinBurnSeconds);
  const concedePenaltyApplied = isConcede ? config.concedePenaltySeconds : 0;
  const totalBurn = Math.max(
    0,
    roundTenths(baseBurn + concedePenaltyApplied + foulClockDelta)
  );
  return { baseBurn, minBurnApplied, concedePenaltyApplied, totalBurn };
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
    score: { A: 0, B: 0 },
    bankSeconds: { A: cfg.bankSeconds, B: cfg.bankSeconds },
    inningElapsedSeconds: 0,
    inningCapRemaining: Math.min(cfg.roundCapSeconds, cfg.bankSeconds),
    pitBreakRemaining: cfg.pitBreakSeconds,
    flagPulledInInning: false,
    pendingBodyPulls: { A: 0, B: 0 },
    currentInningFoulDelta: 0,
    totalElapsedSeconds: 0,
    winner: null,
    winReason: null,
    innings: [],
    fouls: [],
    eventSummary: [
      `FlagRush ${cfg.teamSize}v${cfg.teamSize} ready · Bank ${formatClock(cfg.bankSeconds)} · Cap ${formatClock(cfg.roundCapSeconds)} · Min ${cfg.roundMinBurnSeconds}s + ${cfg.concedePenaltySeconds}s concede`,
    ],
    stats: {
      teamA: {
        offensiveSeconds: 0,
        offensivePoints: 0,
        defensiveSecondsHeld: 0,
        defensivePointsAllowed: 0,
        flagPulls: 0,
        endlineCrosses: 0,
        concessions: 0,
        fouls: 0,
      },
      teamB: {
        offensiveSeconds: 0,
        offensivePoints: 0,
        defensiveSecondsHeld: 0,
        defensivePointsAllowed: 0,
        flagPulls: 0,
        endlineCrosses: 0,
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
  note?: string
): FlagRushState {
  const state = cloneState(rawState);
  const offense = state.offense;
  const defense = oppositeSide(offense);
  const elapsed = roundTenths(state.inningElapsedSeconds);

  const isConcede = outcome === 'concede';
  let totalBankBurned = elapsed;
  let minBurnApplied = false;
  let concedePenaltyApplied = 0;

  if (!state.isOt) {
    if (outcome === 'bank_expired') {
      totalBankBurned = state.bankSeconds[offense];
      concedePenaltyApplied = 0;
    } else {
      const burn = computeInningBurn(
        elapsed,
        isConcede,
        state.config,
        state.currentInningFoulDelta
      );
      totalBankBurned = burn.totalBurn;
      minBurnApplied = burn.minBurnApplied;
      concedePenaltyApplied = burn.concedePenaltyApplied;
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
  if (outcome === 'flag_pull') offStats.flagPulls += 1;
  if (outcome === 'endline_cross') offStats.endlineCrosses += 1;
  if (outcome === 'flag_and_endline') {
    offStats.flagPulls += 1;
    offStats.endlineCrosses += 1;
  }
  if (isConcede) offStats.concessions += 1;

  state.innings.push({
    inningNumber: state.inningNumber,
    isOt: state.isOt,
    otPairIndex: state.otPairIndex,
    offense,
    defense,
    outcome,
    pointsScored,
    elapsedSeconds: elapsed,
    minBurnApplied,
    concedePenaltyApplied,
    foulClockDelta: state.currentInningFoulDelta,
    totalBankBurned,
    bankRemainingAfter: state.isOt ? state.config.otInningCapSeconds : state.bankSeconds[offense],
    note,
  });

  const tag = state.isOt ? `OT${state.otPairIndex}` : `Inn ${state.inningNumber}`;
  const label =
    outcome === 'flag_pull'
      ? `Flag Pull (+${pointsScored})`
      : outcome === 'endline_cross'
        ? `Endline Cross (+${pointsScored})`
        : outcome === 'flag_and_endline'
          ? `Flag + Endline (+${pointsScored})`
          : outcome === 'concede'
            ? 'Conceded'
            : outcome === 'dogso_award'
              ? `Goal-Line Award (+${pointsScored})`
              : outcome === 'bank_expired'
                ? 'Bank Expired'
                : 'Time Cap Hold';

  state.eventSummary.push(
    state.isOt
      ? `${tag} · Team ${offense}: ${label} in ${formatClockPrecise(elapsed)}`
      : `${tag} · Team ${offense}: ${label} · ${formatClock(elapsed)} played, ${formatClock(totalBankBurned)} burned (${formatClock(state.bankSeconds[offense])} left)`
  );

  // Clear per-inning counters
  state.flagPulledInInning = false;
  state.currentInningFoulDelta = 0;
  state.inningElapsedSeconds = 0;
  state.pendingBodyPulls[offense] = 0;
  state.pendingBodyPulls[defense] = 0;

  // Determine match end or next inning
  if (state.isOt) {
    const half: OtHalfResult = {
      offense,
      points: pointsScored,
      elapsedSeconds: elapsed,
      outcome,
    };

    if (!state.otPreviousHalf) {
      // First half of OT pair finished -> swap offense for second half
      state.otPreviousHalf = half;
      state.offense = defense;
      state.inningNumber += 1;
      state.phase = 'pit_break';
      state.pitBreakRemaining = state.config.pitBreakSeconds;
      state.inningCapRemaining = state.config.otInningCapSeconds;
      return state;
    }

    // Both halves of this OT pair finished -> evaluate Fastest OT Wins!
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

    // Same points scored! If > 0 points, FASTEST OT WINS!
    if (first.points > 0 && Math.abs(first.elapsedSeconds - second.elapsedSeconds) >= 0.05) {
      const winner =
        first.elapsedSeconds < second.elapsedSeconds ? first.offense : second.offense;
      const winTime = Math.min(first.elapsedSeconds, second.elapsedSeconds);
      const loseTime = Math.max(first.elapsedSeconds, second.elapsedSeconds);
      state.winner = winner;
      state.phase = 'match_over';
      state.winReason = `Fastest OT win (${formatClockPrecise(winTime)} vs ${formatClockPrecise(loseTime)})`;
      state.eventSummary.push(`FINAL: Team ${winner} wins — ${state.winReason}`);
      return state;
    }

    // Still deadlocked (both held to 0, or exact identical time to 0.1s) -> next OT pair
    state.otPairIndex += 1;
    // Alternate who attacks first in the next pair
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

  // If a team is completely out of bank and strictly behind, they cannot score again -> match over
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

  // Both banks exhausted
  if (aBank <= 0 && bBank <= 0) {
    if (aScore !== bScore) {
      const winner: TeamSide = aScore > bScore ? 'A' : 'B';
      state.winner = winner;
      state.phase = 'match_over';
      state.winReason = `Higher score at bank exhaustion (${aScore}–${bScore})`;
      state.eventSummary.push(`FINAL: Team ${winner} wins — ${state.winReason}`);
      return state;
    }
    // Tied -> Extra Innings OT!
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

  // Choose next offensive team (supports consecutive offensive innings if opponent is at 0:00)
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
  | { type: 'FLAG_PULL' }
  | { type: 'ENDLINE_CROSS' }
  | { type: 'CONCEDE' }
  | { type: 'FORCE_TIME_CAP' }
  | {
      type: 'NXL_FOUL';
      team: TeamSide;
      severity: FoulSeverity;
      nullifyObjective?: boolean;
      goalLineAwardPoints?: number;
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
      next.flagPulledInInning = false;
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
        return finalizeInning(
          next,
          isBankExpiry ? 'bank_expired' : 'time_cap',
          next.flagPulledInInning ? next.config.flagPoints : 0
        );
      }

      next.inningElapsedSeconds = updatedElapsed;
      next.inningCapRemaining = Math.max(0, roundTenths(effectiveCap - updatedElapsed));
      return next;
    }

    case 'FLAG_PULL': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      if (state.config.flagEndsInning) {
        return finalizeInning(state, 'flag_pull', state.config.flagPoints);
      }
      const next = cloneState(state);
      next.flagPulledInInning = true;
      next.eventSummary.push(
        `Inn ${next.inningNumber} · Team ${next.offense} pulled center flag at ${formatClockPrecise(next.inningElapsedSeconds)}`
      );
      return next;
    }

    case 'ENDLINE_CROSS': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      if (state.flagPulledInInning && !state.config.flagEndsInning) {
        return finalizeInning(
          state,
          'flag_and_endline',
          state.config.flagPoints + state.config.endlinePoints
        );
      }
      return finalizeInning(state, 'endline_cross', state.config.endlinePoints);
    }

    case 'CONCEDE': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      return finalizeInning(
        state,
        'concede',
        state.flagPulledInInning && !state.config.flagEndsInning
          ? state.config.flagPoints
          : 0
      );
    }

    case 'FORCE_TIME_CAP': {
      if (state.phase !== 'live_inning' && state.phase !== 'paused') return state;
      const isBankExpiry =
        !state.isOt && state.bankSeconds[state.offense] <= state.config.roundCapSeconds;
      return finalizeInning(
        state,
        isBankExpiry ? 'bank_expired' : 'time_cap',
        state.flagPulledInInning ? state.config.flagPoints : 0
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
        awardedPoints: action.goalLineAwardPoints ?? 0,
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

      if (action.goalLineAwardPoints && role === 'defense') {
        return finalizeInning(
          next,
          'dogso_award',
          action.goalLineAwardPoints,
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
    true,
    state.config,
    state.currentInningFoulDelta
  );
  return Math.min(state.bankSeconds[state.offense], burn.totalBurn);
}
