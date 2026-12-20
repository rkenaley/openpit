export type TeamSide = 'A' | 'B';

export type AppaDivision =
  | 'RENTAL'
  | 'REC'
  | 'D6'
  | 'D5'
  | 'D4'
  | 'D3'
  | 'D2'
  | 'D1'
  | 'SEMI_PRO'
  | 'PRO';

export type PlayerPosition = 'Snake' | 'Dorito' | 'Mid' | 'Back' | 'Flex' | 'Mech';

export type RulesetKind = 'flagrush' | 'simple';

export type MatchEndMode = 'bank_exhaustion' | 'race_to';

export type FieldZone = 0 | 1 | 2 | 3;

export interface FlagRushConfig {
  teamSize: number; // 3..7
  endMode: MatchEndMode;
  targetPoints: number; // used when endMode === 'race_to' (e.g. 25)
  bankSeconds: number; // per-team offensive clock bank
  roundCapSeconds: number; // max live seconds per inning
  roundMinBurnSeconds: number; // minimum bank cost per completed inning (default 20)
  concedePenaltySeconds: number; // added on top of max(elapsed, minBurn) (default 20)
  snatchBurnPenaltySeconds: number; // defensive turnover clock burn on Snatch (default 15)
  pitBreakSeconds: number; // rest between innings, incl. consecutive offense
  otInningCapSeconds: number; // per-inning cap in extra innings OT
  zone1Points: number; // default 1
  zone2Points: number; // default 2
  zone3Points: number; // default 3
  wallHangPoints: number; // default 10 (overwrites zone points)
}

export interface RulesetDescriptor {
  id: string;
  name: string;
  shortName: string;
  kind: RulesetKind;
  ratingBucket: string; // separates MMR ladders cleanly by format family
  teamSize: number;
  minTeamSize: number;
  maxTeamSize: number;
  allowUneven: boolean;
  description: string;
  flagRush?: FlagRushConfig;
}

export interface RatingSnapshot {
  mu: number;
  sigma: number;
  /** Conservative display rating scaled to intuitive esports MMR */
  mmr: number;
  wins: number;
  losses: number;
  ties: number;
  streak: number; // positive = win streak, negative = loss streak
  matchesPlayed: number;
  // FlagRush NSL-harmonized telemetry
  offensiveSeconds: number;
  offensivePoints: number;
  defensiveSecondsHeld: number;
  defensivePointsAllowed: number;
  wallHangs: number;
  snatches: number;
  zonePoints: number;
  concessions: number;
  foulsCommitted: number;
}

export interface Player {
  id: string;
  displayName: string;
  callsign: string;
  appaId?: string;
  appaDivision: AppaDivision;
  appaVerified: boolean;
  primaryPosition: PlayerPosition;
  lookingForSquad: boolean;
  lfgNote?: string;
  homeFieldId?: string;
  partyId?: string; // linked friends/duos stay together
  ready: boolean;
  lastPlayedRound: number; // fair sit-out rotation
  gamesToday: number;
  isGuest?: boolean;
  /** Per ratingBucket skill profiles */
  ratings: Record<string, RatingSnapshot>;
}

export interface FieldInfo {
  id: string;
  name: string;
  city: string;
  state: string;
  activeLayouts: string[];
  partnerBadge?: boolean;
}

export interface TeamAssignment {
  rulesetId: string;
  teamA: Player[];
  teamB: Player[];
  bench: Player[];
  /** OpenSkill predicted win probability for Team A in [0, 1] */
  predictedWinA: number;
  /** 0..100 balance score (100 = exact 50/50 dead heat) */
  balanceScore: number;
  balanceLabel: string;
  partyIntegrityOk: boolean;
  note?: string;
}

export interface TeamMatchTelemetry {
  offensiveSeconds: number;
  offensivePoints: number;
  defensiveSecondsHeld: number;
  defensivePointsAllowed: number;
  wallHangs: number;
  snatches: number;
  zonePoints: number;
  concessions: number;
  fouls: number;
}

export interface MatchStatsDelta {
  teamA: TeamMatchTelemetry;
  teamB: TeamMatchTelemetry;
}

export interface MatchRecord {
  id: string;
  timestamp: string;
  fieldId: string;
  rulesetId: string;
  ratingBucket: string;
  teamAIds: string[];
  teamBIds: string[];
  scoreA: number;
  scoreB: number;
  winner: TeamSide | 'TIE';
  predictedWinA: number;
  durationSeconds: number;
  otPairsPlayed?: number;
  winReason?: string;
  flagRushStats?: MatchStatsDelta;
  mmrDeltas: Record<string, number>;
  eventsSummary?: string[];
}
