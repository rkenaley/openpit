import {
  applyMatchResult,
  createSeededRating,
  getRulesetById,
  type AppaDivision,
  type FieldInfo,
  type MatchRecord,
  type Player,
  type PlayerPosition,
} from '@openpit/core';

export const SEED_FIELDS: FieldInfo[] = [
  {
    id: 'field-keystone',
    name: 'Keystone Tactical Park',
    city: 'Pittsburgh',
    state: 'PA',
    activeLayouts: ['NXL World Cup Turf', 'FlagRush Asymmetric #1', 'Hyperball Arena'],
    partnerBadge: true,
  },
  {
    id: 'field-ironcity',
    name: 'Iron City Airball',
    city: 'Greensburg',
    state: 'PA',
    activeLayouts: ['Regional Event #2', '3v3 Mech Ring'],
    partnerBadge: true,
  },
  {
    id: 'field-crossfire',
    name: 'Crossfire Woods & Turf',
    city: 'Cleveland',
    state: 'OH',
    activeLayouts: ['Speedball Field A', 'Scenario Village'],
  },
];

interface RawSeedPlayer {
  id: string;
  displayName: string;
  callsign: string;
  appaId?: string;
  appaDivision: AppaDivision;
  appaVerified: boolean;
  primaryPosition: PlayerPosition;
  lookingForSquad: boolean;
  lfgNote?: string;
  partyId?: string;
  ready: boolean;
}

const RAW_PLAYERS: RawSeedPlayer[] = [
  {
    id: 'p1',
    displayName: 'Marcus Vance',
    callsign: 'Viper',
    appaId: 'APPA-104218',
    appaDivision: 'D2',
    appaVerified: true,
    primaryPosition: 'Snake',
    lookingForSquad: true,
    lfgNote: 'Free agent for regional D3/D2 5-man roster. Fast break shooter.',
    ready: true,
  },
  {
    id: 'p2',
    displayName: 'Elena Rostova',
    callsign: 'Ghost',
    appaId: 'APPA-209331',
    appaDivision: 'D3',
    appaVerified: true,
    primaryPosition: 'Dorito',
    lookingForSquad: false,
    partyId: 'duo-alpha',
    ready: true,
  },
  {
    id: 'p3',
    displayName: 'Devon Brooks',
    callsign: 'Brick',
    appaId: 'APPA-318904',
    appaDivision: 'D4',
    appaVerified: true,
    primaryPosition: 'Back',
    lookingForSquad: true,
    lfgNote: 'Looking to lock down a D4/D5 squad for next season.',
    ready: true,
  },
  {
    id: 'p4',
    displayName: 'Tessa Lin',
    callsign: 'Switch',
    appaId: 'APPA-412007',
    appaDivision: 'D4',
    appaVerified: true,
    primaryPosition: 'Mid',
    lookingForSquad: true,
    lfgNote: 'Comms-heavy mid/anchor. Available Sundays.',
    ready: true,
  },
  {
    id: 'p5',
    displayName: 'Cole Henderson',
    callsign: 'Turbo',
    appaId: 'APPA-550129',
    appaDivision: 'D5',
    appaVerified: true,
    primaryPosition: 'Snake',
    lookingForSquad: true,
    lfgNote: 'Trying to jump from D5 pickup into a real 5-man line.',
    partyId: 'duo-alpha',
    ready: true,
  },
  {
    id: 'p6',
    displayName: 'Jordan Reyes',
    callsign: 'Anchor',
    appaId: 'APPA-601442',
    appaDivision: 'D3',
    appaVerified: true,
    primaryPosition: 'Back',
    lookingForSquad: false,
    ready: true,
  },
  {
    id: 'p7',
    displayName: 'Nadia Kowalski',
    callsign: 'Spark',
    appaId: 'APPA-712098',
    appaDivision: 'D5',
    appaVerified: false,
    primaryPosition: 'Dorito',
    lookingForSquad: true,
    lfgNote: 'Former soccer keeper, love flag runs. Looking for D5/D6 team.',
    ready: true,
  },
  {
    id: 'p8',
    displayName: 'Trevor Mills',
    callsign: 'Pump',
    appaDivision: 'REC',
    appaVerified: false,
    primaryPosition: 'Mech',
    lookingForSquad: false,
    ready: true,
  },
  {
    id: 'p9',
    displayName: 'Sam Patel',
    callsign: 'Apex',
    appaId: 'APPA-822310',
    appaDivision: 'D6',
    appaVerified: true,
    primaryPosition: 'Flex',
    lookingForSquad: true,
    lfgNote: 'New to airball, owns full mech setup. Eager to drill.',
    ready: true,
  },
  {
    id: 'p10',
    displayName: 'Hannah Park',
    callsign: 'Blitz',
    appaDivision: 'REC',
    appaVerified: false,
    primaryPosition: 'Snake',
    lookingForSquad: false,
    ready: true,
  },
  {
    id: 'p11',
    displayName: 'Caleb Foster',
    callsign: 'Diesel',
    appaId: 'APPA-903112',
    appaDivision: 'D4',
    appaVerified: true,
    primaryPosition: 'Mid',
    lookingForSquad: false,
    ready: true,
  },
  {
    id: 'p12',
    displayName: 'Liam O’Connor',
    callsign: 'Rookie',
    appaDivision: 'RENTAL',
    appaVerified: false,
    primaryPosition: 'Flex',
    lookingForSquad: false,
    ready: true,
  },
  {
    id: 'p13',
    displayName: 'Avery Grant',
    callsign: 'Lane',
    appaId: 'APPA-644209',
    appaDivision: 'D2',
    appaVerified: true,
    primaryPosition: 'Back',
    lookingForSquad: true,
    lfgNote: 'Captain forming a FlagRush demo squad for spring.',
    ready: false,
  },
  {
    id: 'p14',
    displayName: 'Maya Diaz',
    callsign: 'Zero',
    appaId: 'APPA-788015',
    appaDivision: 'D5',
    appaVerified: true,
    primaryPosition: 'Dorito',
    lookingForSquad: true,
    lfgNote: 'Love playing 3v3 mech & speedball. Open to travel.',
    ready: false,
  },
];

export function createInitialSeed(): {
  players: Player[];
  matches: MatchRecord[];
} {
  let players: Player[] = RAW_PLAYERS.map((rp) => ({
    ...rp,
    homeFieldId: 'field-keystone',
    lastPlayedRound: 0,
    gamesToday: 0,
    ratings: {
      'flagrush-5v5': createSeededRating(rp.appaDivision, rp.appaVerified),
      'xball-5v5': createSeededRating(rp.appaDivision, rp.appaVerified),
      'mech-3v3': createSeededRating(rp.appaDivision, rp.appaVerified),
    },
  }));

  const matches: MatchRecord[] = [];
  const fr5 = getRulesetById('flagrush-5v5');

  // Seed 2 realistic prior FlagRush 5v5 matches so ladder & telemetry shine right away
  const m1 = applyMatchResult(players, {
    matchId: 'seed-m1',
    fieldId: 'field-keystone',
    ruleset: fr5,
    teamAIds: ['p1', 'p3', 'p5', 'p8', 'p12'],
    teamBIds: ['p2', 'p6', 'p4', 'p7', 'p10'],
    scoreA: 5,
    scoreB: 4,
    winner: 'A',
    durationSeconds: 690,
    roundCounter: 1,
    otPairsPlayed: 1,
    winReason: 'Fastest OT win (0:21.4 vs 0:31.8)',
    flagRushStats: {
      teamA: {
        offensiveSeconds: 312,
        offensivePoints: 5,
        defensiveSecondsHeld: 344,
        defensivePointsAllowed: 4,
        flagPulls: 3,
        endlineCrosses: 1,
        concessions: 1,
        fouls: 0,
      },
      teamB: {
        offensiveSeconds: 344,
        offensivePoints: 4,
        defensiveSecondsHeld: 312,
        defensivePointsAllowed: 5,
        flagPulls: 2,
        endlineCrosses: 1,
        concessions: 0,
        fouls: 1,
      },
    },
    eventsSummary: [
      'Inn 1 · Team A: Flag Pull (+1) · 0:24 played, 0:24 burned',
      'Inn 4 · Team A: Conceded · 0:08 played, 0:40 burned (min 20s + 20s penalty)',
      'OT1 · Team B: Flag Pull (+1) in 0:31.8',
      'OT1 · Team A: Flag Pull (+1) in 0:21.4 — FASTEST OT WIN',
    ],
  });
  players = m1.updatedPlayers;
  matches.push(m1.matchRecord);

  const m2 = applyMatchResult(players, {
    matchId: 'seed-m2',
    fieldId: 'field-keystone',
    ruleset: fr5,
    teamAIds: ['p2', 'p5', 'p11', 'p9', 'p10'],
    teamBIds: ['p6', 'p3', 'p4', 'p7', 'p8'],
    scoreA: 4,
    scoreB: 6,
    winner: 'B',
    durationSeconds: 705,
    roundCounter: 2,
    winReason: 'Higher score at bank exhaustion (6–4)',
    flagRushStats: {
      teamA: {
        offensiveSeconds: 320,
        offensivePoints: 4,
        defensiveSecondsHeld: 360,
        defensivePointsAllowed: 6,
        flagPulls: 2,
        endlineCrosses: 1,
        concessions: 1,
        fouls: 1,
      },
      teamB: {
        offensiveSeconds: 360,
        offensivePoints: 6,
        defensiveSecondsHeld: 320,
        defensivePointsAllowed: 4,
        flagPulls: 2,
        endlineCrosses: 2,
        concessions: 0,
        fouls: 0,
      },
    },
    eventsSummary: [
      'Inn 2 · Team B: Endline Cross (+2) · 0:51 played, 0:51 burned',
      'Inn 6 · Team A bank at 0:00 — Team B consecutive offense to close out 6–4',
    ],
  });
  players = m2.updatedPlayers;
  matches.push(m2.matchRecord);

  // Reset today counters slightly so rotation test starts crisp
  players = players.map((p) => ({
    ...p,
    gamesToday: 0,
    lastPlayedRound: 0,
  }));

  return { players, matches };
}
