export interface BrandConfig {
  /** Ruleset-independent matchmaking & social platform name */
  platformName: string;
  platformTagline: string;
  /** Flagship dual chess-clock asymmetric format name */
  flagshipFormatName: string;
  flagshipFormatTagline: string;
  repoUrl: string;
  license: string;
}

/**
 * Single source of truth for naming so the entire repo, UI, and deck
 * can be rebranded in one edit.
 * Alternate format names considered: BankBall, SplitClock, OverClock, ClockRun.
 */
export const BRAND: BrandConfig = {
  platformName: 'OpenPit',
  platformTagline: 'Free, open-source matchmaking & ready-up hub for paintball.',
  flagshipFormatName: 'FlagRush Paintball',
  flagshipFormatTagline: 'Dual-clock asymmetric paintball.',
  repoUrl: 'https://github.com/rkenaley/openpit',
  license: 'MIT',
};
