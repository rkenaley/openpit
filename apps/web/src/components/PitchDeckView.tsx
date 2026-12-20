import { useEffect, useState } from 'react';
import { BRAND } from '@openpit/core';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Printer,
} from 'lucide-react';

interface PitchDeckViewProps {
  onJumpToLobby: () => void;
  onJumpToRunner: () => void;
}

interface SlideDef {
  id: number;
  kicker: string;
  render: () => React.ReactNode;
}

export function PitchDeckView({ onJumpToLobby, onJumpToRunner }: PitchDeckViewProps) {
  const [index, setIndex] = useState(0);

  const slides: SlideDef[] = [
    {
      id: 1,
      kicker: '01 / Open-Source Initiative to Grow Paintball',
      render: () => (
        <div>
          <div className="row mb-3">
            <span className="badge badge-lime">MIT LICENSED · $0 FOREVER</span>
            <span className="badge badge-cyan">BUILT FOR FIELDS &amp; MANUFACTURERS</span>
          </div>
          <h1 className="slide-h1">
            {BRAND.platformName} <span className="text-lime">×</span>{' '}
            <span className="text-cyan">{BRAND.flagshipFormatName}</span>
          </h1>
          <p className="slide-lead">
            Esports-grade matchmaking, ready-up social lobbies, and a dual chess-clock competitive format—built as <strong>free, open-source infrastructure</strong> so every local paintball field guarantees great games every weekend.
          </p>
          <div className="grid-3 mt-4">
            <div className="stat-tile">
              <div className="stat-label">Software Cost</div>
              <div className="stat-value text-lime">$0</div>
              <div className="text-xs text-dim">Open source, zero SaaS tax</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">New Gear Required</div>
              <div className="stat-value text-cyan">None</div>
              <div className="text-xs text-dim">Runs on any phone or tablet</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Goal</div>
              <div className="stat-value text-amber">Growth</div>
              <div className="text-xs text-dim">Turn walk-ons into lifers</div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 2,
      kicker: '02 / The Problem',
      render: () => (
        <div>
          <h2 className="slide-h2">Why Walk-Ons Quit Before Becoming Tournament Players</h2>
          <p className="slide-lead">
            Paintball doesn’t have a gear problem. Markers today are the best they’ve ever been. It has a <strong>matchmaking, progression, and watchability</strong> gap.
          </p>
          <div className="grid-2 mt-4">
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="fw-bold text-red mb-2">At the Local Field</div>
              <ul className="slide-bullets" style={{ marginTop: 6, fontSize: '0.94rem' }}>
                <li>Lopsided pickup games: D3 regulars stomping weekend players</li>
                <li>No persistent rating, match history, or sense of “ranking up”</li>
                <li>Finding a squad still happens in fragmented Facebook groups</li>
              </ul>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="fw-bold text-amber mb-2">In Symmetric X-Ball</div>
              <ul className="slide-bullets" style={{ marginTop: 6, fontSize: '0.94rem' }}>
                <li>Shared clocks create garbage time and stalling when ahead</li>
                <li>Early body loss = snowball; no alternative win condition</li>
                <li>Hard for non-players to watch: 5 duels happen at once with no focal point</li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 3,
      kicker: '03 / The Core Insight',
      render: () => (
        <div>
          <h2 className="slide-h2">Every Modern Esport Won by Solving “Ready Up” First</h2>
          <p className="slide-lead">
            CS2, Valorant, and Rocket League don’t ask a brand-new player to recruit a 5-man roster, find a tournament, and book a hotel just to play a fair game.
          </p>
          <div className="grid-3 mt-4">
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-lime">Step 1 · Show Up</div>
              <div className="fw-bold mt-2">Scan QR at Staging</div>
              <p className="text-sm text-muted">
                Solo players, duos, or walk-on guests ready up in 10 seconds at any participating field.
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-cyan">Step 2 · Fair Match</div>
              <div className="fw-bold mt-2">OpenSkill Auto-Balance</div>
              <p className="text-sm text-muted">
                Patent-free TrueSkill equivalent optimizes predicted win probability right to 50% / 50%.
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-amber">Step 3 · Rank &amp; Squad</div>
              <div className="fw-bold mt-2">Feed the Tournament Scene</div>
              <p className="text-sm text-muted">
                Win/loss MMR, chemistry stats, and LFG profiles organically form new D5/D4 teams.
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 4,
      kicker: '04 / Two Modular Pieces',
      render: () => (
        <div>
          <h2 className="slide-h2">
            Ruleset-Independent Hub + Optional Flagship Format
          </h2>
          <p className="slide-lead">
            Fields don’t have to adopt a new game mode on Day 1. {BRAND.platformName} works immediately for X-Ball, Mech 3v3, Hyperball, or weekend walk-ons.
          </p>
          <div className="grid-2 mt-4">
            <div className="team-card team-a">
              <span className="badge badge-lime mb-2">Layer 1 · Universal</span>
              <h3 style={{ margin: '6px 0 8px' }}>{BRAND.platformName} Matchmaker</h3>
              <ul className="slide-bullets" style={{ marginTop: 4, fontSize: '0.94rem' }}>
                <li>QR Ready-Up queue + walk-on guest check-in</li>
                <li>OpenSkill <span className="mono">(μ, σ)</span> balancing + duo party linking</li>
                <li>Fair bench rotation (nobody sits back-to-back)</li>
                <li>Separate MMR ladders per format bucket</li>
                <li>30-second Simple Result logger for any ruleset</li>
              </ul>
            </div>
            <div className="team-card team-b">
              <span className="badge badge-cyan mb-2">Layer 2 · Optional Flagship</span>
              <h3 style={{ margin: '6px 0 8px' }}>{BRAND.flagshipFormatName} Dual Chess Clock</h3>
              <ul className="slide-bullets" style={{ marginTop: 4, fontSize: '0.94rem' }}>
                <li>Asymmetric Offense vs. Defense innings (3v3 to 7v7)</li>
                <li>Separate offensive time banks + per-inning cap</li>
                <li>Race-to-X or Bank Exhaustion end modes</li>
                <li>NXL Minor / Major / Gross fouls mapped to clock economics</li>
                <li>Paired Extra Innings OT — <strong>Fastest Score Wins</strong></li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 5,
      kicker: '05 / Game Theory of the Dual Chess Clock',
      render: () => (
        <div>
          <h2 className="slide-h2">Turning Time Into Ammo Eliminates Garbage Time</h2>
          <p className="slide-lead">
            Unlike shared clocks, only Offense’s bank ticks. Defense can’t score—so <strong>every extra 15 seconds held shrinks Offense’s scoring budget.</strong> And the 20s + 20s burn rule kills free breakout rerolls cleanly:
          </p>
          <div style={{ overflowX: 'auto' }} className="mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Inning Outcome</th>
                  <th>Elapsed</th>
                  <th>Formula: max(elapsed, 20s) + penalty</th>
                  <th>Bank Burned</th>
                  <th>Strategic Consequence</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="fw-bold text-lime">Fast Flag Rush (+1)</td>
                  <td className="mono">0:14</td>
                  <td className="mono text-muted">max(14, 20)</td>
                  <td className="mono fw-bold text-lime">0:20</td>
                  <td className="text-sm">High efficiency (3.0 pts/min), no 8s spam rushes</td>
                </tr>
                <tr>
                  <td className="fw-bold text-cyan">Standard Score (+1/+2)</td>
                  <td className="mono">0:45</td>
                  <td className="mono text-muted">max(45, 20)</td>
                  <td className="mono fw-bold">0:45</td>
                  <td className="text-sm">Exact real offensive time spent</td>
                </tr>
                <tr>
                  <td className="fw-bold text-red">Bad-Break Concede</td>
                  <td className="mono">0:06</td>
                  <td className="mono text-muted">max(6, 20) + 20s penalty</td>
                  <td className="mono fw-bold text-red">0:40</td>
                  <td className="text-sm">Prevents free “bad break reroll” exploit</td>
                </tr>
                <tr>
                  <td className="fw-bold text-amber">Late 1v4 Towel Concede</td>
                  <td className="mono">0:35</td>
                  <td className="mono text-muted">max(35, 20) + 20s penalty</td>
                  <td className="mono fw-bold text-amber">0:55</td>
                  <td className="text-sm">Saves 65s vs. getting bled to the 2:00 cap</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-dim mt-3">
            Consecutive offensive innings when opponent hits 0:00 keep a mandatory configurable Pit Break (default 75s) for physical rest &amp; reload.
          </p>
        </div>
      ),
    },
    {
      id: 6,
      kicker: '06 / Built for Real Paintball Fields',
      render: () => (
        <div>
          <h2 className="slide-h2">Zero New Hardware. Offline-First. 30-Second Turnaround.</h2>
          <p className="slide-lead">
            Software dies at paintball fields when it assumes 5G Wi-Fi, requires six screens per game, or demands expensive sensors.
          </p>
          <div className="grid-2 mt-4">
            <ul className="slide-bullets">
              <li><strong>Offline-First Architecture:</strong> Stores sessions &amp; match ledger locally; syncs when cell signal returns</li>
              <li><strong>Sunlight-Readable Ref UI:</strong> Oversized glove-friendly buttons, tabular clocks, built-in Web Audio airhorn for Bluetooth PA speakers</li>
              <li><strong>Two-Minute Onboarding:</strong> Works with existing inflatable bunkers, flags, pods, and markers</li>
            </ul>
            <ul className="slide-bullets">
              <li><strong>Flexible Player Counts:</strong> Scales cleanly across <strong>3v3, 4v4, 5v5, 6v6, and 7v7</strong> (plus uneven walk-ons)</li>
              <li><strong>Broadcast-Ready Flow:</strong> Offense→Defense directional movement puts cameras &amp; spectators on one clear focal point</li>
              <li><strong>Optional Future Add-On:</strong> Open-source ESP32 wireless flag buzzer (~$30 DIY) &amp; OBS overlay HUD</li>
            </ul>
          </div>
        </div>
      ),
    },
    {
      id: 7,
      kicker: '07 / Why Fields & Industry Partners Win',
      render: () => (
        <div>
          <h2 className="slide-h2">Zero Licensing Fees — The Entire Industry Captures the Upside</h2>
          <p className="slide-lead">
            When every local field offers fair, social, ranked games, the entire paintball industry flywheel accelerates.
          </p>
          <div className="grid-3 mt-4">
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-lime">Fields</div>
              <div className="fw-bold mt-2">Higher Repeat Attendance</div>
              <p className="text-sm text-muted">
                Solo players show up confidently knowing they’ll get balanced games and meet regulars—boosting paint sales every weekend.
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-cyan">Equipment Makers</div>
              <div className="fw-bold mt-2">Faster Gear Upgrades</div>
              <p className="text-sm text-muted">
                The biggest driver of upgrading markers and entering tournaments isn’t an ad—it’s catching the competitive bug and joining a local squad.
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-amber">Brand Halo</div>
              <div className="fw-bold mt-2">Co-Brand Open Growth</div>
              <p className="text-sm text-muted">
                MIT-licensed with zero lock-in. Any industry partner can co-sponsor the free Field Partner badge &amp; pilot events.
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 8,
      kicker: '08 / APPA / PBLeagues Ecosystem',
      render: () => (
        <div>
          <h2 className="slide-h2">Respects APPA/PBLI — Zero Scraping, Zero Conflict</h2>
          <p className="slide-lead">
            {BRAND.platformName} doesn’t try to replace PBLeagues tournament management. It fills the missing <strong>everyday local pickup &amp; team-formation layer</strong> beneath it.
          </p>
          <div className="grid-2 mt-4">
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="fw-bold text-cyan mb-2">Today (No Public API Needed)</div>
              <ul className="slide-bullets" style={{ marginTop: 4, fontSize: '0.94rem' }}>
                <li>Players enter optional APPA/PBLI ID &amp; division as a Day-1 seed prior</li>
                <li>Field organizers toggle a verified badge at check-in</li>
                <li>OpenSkill uncertainty narrows naturally within 5–10 real matches</li>
              </ul>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="fw-bold text-lime mb-2">Future Official Integration</div>
              <ul className="slide-bullets" style={{ marginTop: 4, fontSize: '0.94rem' }}>
                <li>Clean <span className="mono">RatingSeedProvider</span> interface already built in</li>
                <li>Ready to plug in read-only PBLI lookups if partnered</li>
                <li>Drives more players into official APPA/NXL events</li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 9,
      kicker: '09 / Working Prototype & Open-Source Architecture',
      render: () => (
        <div>
          <h2 className="slide-h2">Not Vaporware — Live Working Code Today</h2>
          <p className="slide-lead">
            You’re looking at the real running app. Clean TypeScript monorepo, MIT-licensed, unit-tested, and ready for weekend field playtests.
          </p>
          <div className="grid-3 mt-4">
            <div className="stat-tile">
              <div className="stat-label">@openpit/core</div>
              <div className="text-sm mt-2">
                OpenSkill balancer, party integrity, bench rotation, APPA priors, deterministic {BRAND.flagshipFormatName} reducer
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">@openpit/web</div>
              <div className="text-sm mt-2">
                Offline-capable Ready-Up Lobby, dual chess-clock runner with audio airhorn, MMR ladder &amp; LFG hub
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Open Telemetry</div>
              <div className="text-sm mt-2">
                Append-only JSON/CSV match ledger to objectively prove balance, PPM &amp; player retention
              </div>
            </div>
          </div>
          <div className="row mt-4 no-print">
            <button className="btn btn-primary btn-lg" onClick={onJumpToLobby}>
              Try Live Ready-Up Demo <ExternalLink size={16} />
            </button>
            <button className="btn btn-cyan btn-lg" onClick={onJumpToRunner}>
              Try Dual Chess Clock Demo <ExternalLink size={16} />
            </button>
          </div>
        </div>
      ),
    },
    {
      id: 10,
      kicker: '10 / The Ask — 4-Weekend Field Pilot',
      render: () => (
        <div>
          <h2 className="slide-h2">One Simple Pilot to Prove It With Real Data</h2>
          <p className="slide-lead">
            We don’t need a massive league overhaul or a software budget. We just need <strong>1–3 partner fields</strong> and a handful of Saturday sessions.
          </p>
          <div className="grid-3 mt-4">
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-lime">1. Fields (1–3 Sites)</div>
              <p className="text-sm text-muted mt-2">
                Run the free QR Ready-Up lobby for Saturday speedball or mech open play (classic rules OR {BRAND.flagshipFormatName}).
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-cyan">2. Measure (4 Weekends)</div>
              <p className="text-sm text-muted mt-2">
                Track close-game % (win prob vs outcome), repeat check-ins, Offense PPM, Defense hold times, and player feedback.
              </p>
            </div>
            <div className="card" style={{ background: 'var(--bg-elev)' }}>
              <div className="stat-label text-amber">3. Share Openly</div>
              <p className="text-sm text-muted mt-2">
                Publish gameplay video, anonymized data, and tuned v1.1 rules back to the entire paintball community on GitHub.
              </p>
            </div>
          </div>
          <div
            className="card mt-4"
            style={{
              background: 'linear-gradient(135deg, #16220f, #0f1920)',
              borderColor: 'var(--lime)',
            }}
          >
            <div className="space-between">
              <div>
                <div className="fw-bold" style={{ fontSize: '1.15rem' }}>
                  “Free, open-source infrastructure built strictly to grow the game.”
                </div>
                <div className="text-sm text-muted mt-2">
                  Ryan Kenaley · MIT Open-Source · {BRAND.repoUrl}
                </div>
              </div>
              <span className="badge badge-lime">LET’S RUN A PILOT</span>
            </div>
          </div>
        </div>
      ),
    },
  ];

  const total = slides.length;
  const current = slides[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  return (
    <div style={{ maxWidth: 1020, margin: '0 auto' }}>
      {/* Top deck controls */}
      <div className="space-between mb-3 no-print">
        <div className="row">
          <span className="badge badge-cyan">Partner Pitch Deck</span>
          <span className="text-xs text-muted">
            Use ← / → arrow keys to present · Click Print / PDF to export
          </span>
        </div>
        <div className="row">
          <button className="btn btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print / Save PDF
          </button>
          <span className="badge mono">
            {index + 1} / {total}
          </span>
        </div>
      </div>

      {/* Active Slide */}
      <div className="slide-frame">
        <div>
          <div className="slide-kicker">{current.kicker}</div>
          {current.render()}
        </div>
        <div className="slide-footer">
          <span>
            {BRAND.platformName} × {BRAND.flagshipFormatName} · Free &amp; Open Source ({BRAND.license})
          </span>
          <span className="mono">
            Slide {index + 1} of {total}
          </span>
        </div>
      </div>

      {/* Bottom Navigation Dots */}
      <div className="space-between mt-3 no-print">
        <button
          className="btn"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
        >
          <ChevronLeft size={16} /> Previous
        </button>

        <div className="row" style={{ gap: 6 }}>
          {slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              style={{
                width: i === index ? 26 : 10,
                height: 10,
                borderRadius: 99,
                border: 'none',
                background: i === index ? 'var(--lime)' : 'var(--border-strong)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            />
          ))}
        </div>

        <button
          className="btn btn-primary"
          onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
          disabled={index === total - 1}
        >
          Next <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
