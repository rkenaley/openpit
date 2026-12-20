import type { FlagRushConfig, RulesetDescriptor } from './types.js';

export function buildFlagRushConfig(
  teamSize: number,
  overrides: Partial<FlagRushConfig> = {}
): FlagRushConfig {
  const size = Math.max(3, Math.min(7, Math.round(teamSize)));
  const defaultsBySize: Record<number, { bank: number; cap: number; ot: number }> = {
    3: { bank: 240, cap: 75, ot: 60 },
    4: { bank: 300, cap: 95, ot: 75 },
    5: { bank: 360, cap: 120, ot: 90 },
    6: { bank: 450, cap: 135, ot: 105 },
    7: { bank: 540, cap: 150, ot: 120 },
  };
  const d = defaultsBySize[size] ?? defaultsBySize[5];
  return {
    teamSize: size,
    endMode: 'bank_exhaustion',
    targetPoints: 25,
    bankSeconds: d.bank,
    roundCapSeconds: d.cap,
    roundMinBurnSeconds: 20,
    concedePenaltySeconds: 20,
    snatchBurnPenaltySeconds: 15,
    pitBreakSeconds: 75,
    otInningCapSeconds: d.ot,
    zone1Points: 1,
    zone2Points: 2,
    zone3Points: 3,
    wallHangPoints: 10,
    ...overrides,
  };
}

export const RULESET_PRESETS: RulesetDescriptor[] = [
  {
    id: 'flagrush-5v5',
    name: 'FlagRush 5v5 (Dual Clock · NSL Scoring)',
    shortName: 'FlagRush 5s',
    kind: 'flagrush',
    ratingBucket: 'flagrush-5v5',
    teamSize: 5,
    minTeamSize: 5,
    maxTeamSize: 5,
    allowUneven: false,
    description:
      '6:00 banks, 2:00 cap, Zones 1/2/3 = 1/2/3 pts, Wall Hang = 10 pts, Snatch = +15s turnover burn, 20s min + 20s concede, NXL fouls, fastest OT wins.',
    flagRush: buildFlagRushConfig(5),
  },
  {
    id: 'flagrush-3v3',
    name: 'FlagRush 3v3 (Fast Bank · NSL Scoring)',
    shortName: 'FlagRush 3s',
    kind: 'flagrush',
    ratingBucket: 'flagrush-3v3',
    teamSize: 3,
    minTeamSize: 3,
    maxTeamSize: 3,
    allowUneven: false,
    description:
      '4:00 banks, 1:15 cap, Zones 1/2/3 + 10-pt Wall Hang, +15s Snatch turnover burn. Built for tight local rosters and rapid playtesting.',
    flagRush: buildFlagRushConfig(3),
  },
  {
    id: 'flagrush-7v7',
    name: 'FlagRush 7v7 (Full Squad · NSL Scoring)',
    shortName: 'FlagRush 7s',
    kind: 'flagrush',
    ratingBucket: 'flagrush-7v7',
    teamSize: 7,
    minTeamSize: 7,
    maxTeamSize: 7,
    allowUneven: false,
    description:
      '9:00 banks, 2:30 cap, Zones 1/2/3 + 10-pt Wall Hang, +15s Snatch turnover burn. Classic 7-man tactical depth.',
    flagRush: buildFlagRushConfig(7),
  },
  {
    id: 'flagrush-race-5v5',
    name: 'FlagRush 5v5 (Race to 25)',
    shortName: 'FR5 Race-25',
    kind: 'flagrush',
    ratingBucket: 'flagrush-5v5',
    teamSize: 5,
    minTeamSize: 5,
    maxTeamSize: 5,
    allowUneven: false,
    description:
      'First to 25 points with 6:00 offensive banks (Zones 1/2/3, Wall Hang = 10, +15s Snatch burn).',
    flagRush: buildFlagRushConfig(5, { endMode: 'race_to', targetPoints: 25 }),
  },
  {
    id: 'xball-5v5',
    name: 'Classic X-Ball 5v5',
    shortName: 'X-Ball 5s',
    kind: 'simple',
    ratingBucket: 'xball-5v5',
    teamSize: 5,
    minTeamSize: 5,
    maxTeamSize: 5,
    allowUneven: false,
    description:
      'Standard NXL-style symmetric 5v5 point play. Ready-up & OpenSkill balancing work immediately with zero rule changes.',
  },
  {
    id: 'mech-3v3',
    name: 'Mech 3v3 Speedball / Hyperball',
    shortName: 'Mech 3s',
    kind: 'simple',
    ratingBucket: 'mech-3v3',
    teamSize: 3,
    minTeamSize: 3,
    maxTeamSize: 3,
    allowUneven: false,
    description:
      'Mechanical markers only, 3v3 balanced pickup matches with simple W/L reporting and dedicated ladder.',
  },
  {
    id: 'walkon-open',
    name: 'Walk-On Open (Any Size)',
    shortName: 'Walk-On',
    kind: 'simple',
    ratingBucket: 'walkon-open',
    teamSize: 5,
    minTeamSize: 3,
    maxTeamSize: 7,
    allowUneven: true,
    description:
      'Flexible weekend walk-on queue. Splits everyone checked in evenly (handles uneven counts cleanly).',
  },
];

export function getRulesetById(id: string): RulesetDescriptor {
  return RULESET_PRESETS.find((r) => r.id === id) ?? RULESET_PRESETS[0];
}
