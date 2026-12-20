import { rating } from 'openskill';
import type { AppaDivision, RatingSnapshot } from './types.js';

export interface DivisionPrior {
  division: AppaDivision;
  label: string;
  shortLabel: string;
  mu: number;
  sigma: number;
  description: string;
}

/**
 * OpenSkill prior mapping from APPA/PBLeagues classifications.
 * Verified tournament players receive a tighter sigma; casual/walk-on
 * players start with a wider sigma so local win/loss results calibrate
 * them quickly (typically within 5-10 matches).
 */
export const APPA_PRIORS: Record<AppaDivision, DivisionPrior> = {
  RENTAL: {
    division: 'RENTAL',
    label: 'Rental / First-Timer',
    shortLabel: 'Rental',
    mu: 16,
    sigma: 8.5,
    description: 'Brand new or playing with rental equipment',
  },
  REC: {
    division: 'REC',
    label: 'Rec / Walk-On',
    shortLabel: 'Rec',
    mu: 21,
    sigma: 8.0,
    description: 'Regular weekend player, owns gear, minimal tournament history',
  },
  D6: {
    division: 'D6',
    label: 'Division 6 (Novice)',
    shortLabel: 'D6',
    mu: 24,
    sigma: 7.2,
    description: 'Entry-level competitive / beginner 3-man & 5-man',
  },
  D5: {
    division: 'D5',
    label: 'Division 5',
    shortLabel: 'D5',
    mu: 27,
    sigma: 6.8,
    description: 'Consistent divisional airball / regional series competitor',
  },
  D4: {
    division: 'D4',
    label: 'Division 4',
    shortLabel: 'D4',
    mu: 30,
    sigma: 6.3,
    description: 'Strong divisional competitor, solid gunfighting & communication',
  },
  D3: {
    division: 'D3',
    label: 'Division 3',
    shortLabel: 'D3',
    mu: 33.5,
    sigma: 5.8,
    description: 'Experienced regional/national divisional player',
  },
  D2: {
    division: 'D2',
    label: 'Division 2',
    shortLabel: 'D2',
    mu: 37,
    sigma: 5.4,
    description: 'High-level national circuit competitor',
  },
  D1: {
    division: 'D1',
    label: 'Division 1',
    shortLabel: 'D1',
    mu: 40.5,
    sigma: 5.0,
    description: 'Elite amateur / borderline semi-pro',
  },
  SEMI_PRO: {
    division: 'SEMI_PRO',
    label: 'Semi-Pro',
    shortLabel: 'Semi-Pro',
    mu: 43.5,
    sigma: 4.7,
    description: 'Semi-professional NXL / international series',
  },
  PRO: {
    division: 'PRO',
    label: 'Pro',
    shortLabel: 'Pro',
    mu: 47,
    sigma: 4.4,
    description: 'Active or former professional roster player',
  },
};

export const APPA_DIVISION_ORDER: AppaDivision[] = [
  'RENTAL',
  'REC',
  'D6',
  'D5',
  'D4',
  'D3',
  'D2',
  'D1',
  'SEMI_PRO',
  'PRO',
];

/**
 * Converts OpenSkill (mu, sigma) into a clean, intuitive esports MMR.
 * Conservative skill estimate = mu - 3 * sigma (so brand-new players rise
 * visibly as their uncertainty shrinks).
 */
export function computeDisplayMmr(mu: number, sigma: number): number {
  const conservative = mu - 3 * sigma;
  return Math.max(100, Math.round(1000 + conservative * 32));
}

export function createSeededRating(
  division: AppaDivision,
  verified = false
): RatingSnapshot {
  const prior = APPA_PRIORS[division] ?? APPA_PRIORS.REC;
  // Verified APPA/PBLI profile narrows initial uncertainty slightly
  const sigma = verified ? Math.max(3.2, prior.sigma * 0.85) : prior.sigma;
  const r = rating({ mu: prior.mu, sigma });
  return {
    mu: r.mu,
    sigma: r.sigma,
    mmr: computeDisplayMmr(r.mu, r.sigma),
    wins: 0,
    losses: 0,
    ties: 0,
    streak: 0,
    matchesPlayed: 0,
    offensiveSeconds: 0,
    offensivePoints: 0,
    defensiveSecondsHeld: 0,
    defensivePointsAllowed: 0,
    wallHangs: 0,
    snatches: 0,
    zonePoints: 0,
    concessions: 0,
    foulsCommitted: 0,
  };
}

/**
 * Extension point for future official APPA/PBLeagues API integration.
 * Right now PBLeagues has no public developer API, so OpenPit uses
 * self-reported + organizer-verified priors by default.
 */
export interface RatingSeedProvider {
  name: string;
  lookupById(externalId: string): Promise<{
    division: AppaDivision;
    verified: boolean;
    displayName?: string;
  } | null>;
}

export const SelfReportedAppaProvider: RatingSeedProvider = {
  name: 'Self-Reported APPA/PBLI (Organizer Verified)',
  async lookupById() {
    return null;
  },
};
