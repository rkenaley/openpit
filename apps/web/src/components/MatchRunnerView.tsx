import { useEffect, useRef, useState } from 'react';
import {
  buildFlagRushConfig,
  createFlagRushState,
  formatClock,
  formatClockPrecise,
  NXL_FOUL_RULES,
  oppositeSide,
  pointsForZone,
  previewConcedeBurn,
  previewSnatchBurn,
  reduceFlagRush,
  type FieldZone,
  type FlagRushState,
  type FoulSeverity,
  type MatchStatsDelta,
  type RulesetDescriptor,
  type TeamAssignment,
  type TeamSide,
} from '@openpit/core';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FastForward,
  Flag,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { playAirhorn, playBeep, playFoulBuzz, playGoalChime } from '../lib/audio';

interface MatchRunnerViewProps {
  ruleset: RulesetDescriptor;
  assignment: TeamAssignment | null;
  onCommitMatch: (payload: {
    scoreA: number;
    scoreB: number;
    winner: TeamSide | 'TIE';
    durationSeconds: number;
    otPairsPlayed?: number;
    winReason?: string;
    flagRushStats?: MatchStatsDelta;
    eventsSummary?: string[];
  }) => void;
  onBackToLobby: () => void;
}

const ZONES: Array<{ z: FieldZone; label: string; ptsLabel: string }> = [
  { z: 0, label: 'Home Box', ptsLabel: '0 pts' },
  { z: 1, label: 'Zone 1', ptsLabel: '+1 pt' },
  { z: 2, label: 'Zone 2', ptsLabel: '+2 pts' },
  { z: 3, label: 'Zone 3', ptsLabel: '+3 pts' },
];

export function MatchRunnerView({
  ruleset,
  assignment,
  onCommitMatch,
  onBackToLobby,
}: MatchRunnerViewProps) {
  const isFlagRush = ruleset.kind === 'flagrush' && Boolean(ruleset.flagRush);

  // Simple mode state
  const [simpleScoreA, setSimpleScoreA] = useState(5);
  const [simpleScoreB, setSimpleScoreB] = useState(4);
  const [simpleDurationMin, setSimpleDurationMin] = useState(12);

  // FlagRush dual chess-clock state + undo history
  const [soundOn, setSoundOn] = useState(true);
  const [clockState, setClockState] = useState<FlagRushState>(() =>
    createFlagRushState(ruleset.flagRush ?? buildFlagRushConfig(5), 'A')
  );
  const [history, setHistory] = useState<FlagRushState[]>([]);
  const [showFoulPanel, setShowFoulPanel] = useState(false);
  const [foulTeam, setFoulTeam] = useState<TeamSide>('B');
  const [foulSeverity, setFoulSeverity] = useState<FoulSeverity>('minor');
  const [goalLineAwardHang, setGoalLineAwardHang] = useState(false);
  const lastBeepSecRef = useRef<number | null>(null);
  const [committed, setCommitted] = useState(false);

  useEffect(() => {
    setClockState(
      createFlagRushState(ruleset.flagRush ?? buildFlagRushConfig(5), 'A')
    );
    setHistory([]);
    setCommitted(false);
  }, [ruleset.id]);

  // Real-time 100ms ticker for live innings & pit breaks
  useEffect(() => {
    if (!isFlagRush) return;
    if (clockState.phase !== 'live_inning' && clockState.phase !== 'pit_break') {
      return;
    }
    const id = window.setInterval(() => {
      setClockState((prev) => {
        const next = reduceFlagRush(prev, { type: 'TICK', dtSeconds: 0.1 });
        if (soundOn) {
          if (prev.phase === 'live_inning' && next.phase === 'pit_break') {
            playAirhorn(500);
          } else if (prev.phase === 'live_inning' && next.phase === 'match_over') {
            playAirhorn(650);
          } else if (
            next.phase === 'live_inning' &&
            next.inningCapRemaining <= 10 &&
            next.inningCapRemaining > 0
          ) {
            const sec = Math.ceil(next.inningCapRemaining);
            if (lastBeepSecRef.current !== sec) {
              lastBeepSecRef.current = sec;
              playBeep(sec <= 3 ? 1100 : 720, 90, 0.14);
            }
          } else if (
            next.phase === 'pit_break' &&
            next.pitBreakRemaining <= 5 &&
            next.pitBreakRemaining > 0
          ) {
            const sec = Math.ceil(next.pitBreakRemaining);
            if (lastBeepSecRef.current !== sec) {
              lastBeepSecRef.current = sec;
              playBeep(620, 80, 0.1);
            }
          }
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [isFlagRush, clockState.phase, soundOn]);

  const dispatch = (
    action: Parameters<typeof reduceFlagRush>[1],
    sound?: () => void
  ) => {
    setHistory((h) => [...h.slice(-29), clockState]);
    lastBeepSecRef.current = null;
    if (soundOn && sound) sound();
    setClockState((prev) => reduceFlagRush(prev, action));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setClockState(prev);
  };

  const handleResetClock = () => {
    setClockState(
      createFlagRushState(ruleset.flagRush ?? buildFlagRushConfig(5), 'A')
    );
    setHistory([]);
    setCommitted(false);
  };

  const handleSaveFlagRushResult = () => {
    if (!clockState.winner || committed) return;
    onCommitMatch({
      scoreA: clockState.score.A,
      scoreB: clockState.score.B,
      winner: clockState.winner,
      durationSeconds: Math.round(clockState.totalElapsedSeconds),
      otPairsPlayed: clockState.isOt ? clockState.otPairIndex : 0,
      winReason: clockState.winReason ?? undefined,
      flagRushStats: clockState.stats,
      eventsSummary: clockState.eventSummary.slice(-10),
    });
    setCommitted(true);
  };

  if (!assignment) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <Flag size={32} className="text-dim" />
        <h2 style={{ marginBottom: 6 }}>No Active Match Teams</h2>
        <p className="text-muted">
          Head to the Ready-Up Lobby to generate balanced OpenSkill teams first.
        </p>
        <button className="btn btn-primary mt-3" onClick={onBackToLobby}>
          <ArrowLeft size={16} /> Back to Ready-Up
        </button>
      </div>
    );
  }

  const teamANames = assignment.teamA.map((p) => p.callsign).join(', ');
  const teamBNames = assignment.teamB.map((p) => p.callsign).join(', ');

  // -------- SIMPLE RESULT MODE --------
  if (!isFlagRush) {
    return (
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="space-between mb-4">
          <button className="btn btn-sm" onClick={onBackToLobby}>
            <ArrowLeft size={14} /> Lobby
          </button>
          <span className="badge badge-cyan">{ruleset.name} · Simple Result Mode</span>
        </div>

        <div className="card">
          <h2 className="card-title mb-2">Log Match Result (30-Second Turnaround)</h2>
          <p className="card-sub mb-4">
            Works for any format — X-Ball, Mech 3v3, Woodsball, or Walk-Ons. Updates OpenSkill MMR immediately.
          </p>

          <div className="grid-2 mb-4">
            <div className="team-card team-a">
              <div className="fw-bold text-lime mb-2">TEAM A</div>
              <div className="text-sm text-muted mb-3">{teamANames}</div>
              <label className="field-label">Score</label>
              <input
                type="number"
                min={0}
                className="input mono"
                style={{ width: '100%', fontSize: '1.6rem', fontWeight: 800 }}
                value={simpleScoreA}
                onChange={(e) => setSimpleScoreA(Math.max(0, Number(e.target.value)))}
              />
            </div>

            <div className="team-card team-b">
              <div className="fw-bold text-cyan mb-2">TEAM B</div>
              <div className="text-sm text-muted mb-3">{teamBNames}</div>
              <label className="field-label">Score</label>
              <input
                type="number"
                min={0}
                className="input mono"
                style={{ width: '100%', fontSize: '1.6rem', fontWeight: 800 }}
                value={simpleScoreB}
                onChange={(e) => setSimpleScoreB(Math.max(0, Number(e.target.value)))}
              />
            </div>
          </div>

          <div className="mb-4" style={{ maxWidth: 220 }}>
            <label className="field-label">Approx. Duration (mins)</label>
            <input
              type="number"
              min={1}
              className="input mono"
              style={{ width: '100%' }}
              value={simpleDurationMin}
              onChange={(e) => setSimpleDurationMin(Math.max(1, Number(e.target.value)))}
            />
          </div>

          <div className="grid-3">
            <button
              className="btn btn-primary btn-lg"
              onClick={() =>
                onCommitMatch({
                  scoreA: simpleScoreA,
                  scoreB: simpleScoreB,
                  winner: 'A',
                  durationSeconds: simpleDurationMin * 60,
                  winReason: `Manual result (${simpleScoreA}–${simpleScoreB})`,
                })
              }
            >
              <Trophy size={17} /> Team A Won
            </button>
            <button
              className="btn btn-lg"
              onClick={() =>
                onCommitMatch({
                  scoreA: simpleScoreA,
                  scoreB: simpleScoreB,
                  winner: 'TIE',
                  durationSeconds: simpleDurationMin * 60,
                  winReason: `Draw (${simpleScoreA}–${simpleScoreB})`,
                })
              }
            >
              Tie / Draw
            </button>
            <button
              className="btn btn-cyan btn-lg"
              onClick={() =>
                onCommitMatch({
                  scoreA: simpleScoreA,
                  scoreB: simpleScoreB,
                  winner: 'B',
                  durationSeconds: simpleDurationMin * 60,
                  winReason: `Manual result (${simpleScoreB}–${simpleScoreA})`,
                })
              }
            >
              <Trophy size={17} /> Team B Won
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------- FLAGRUSH NSL-HARMONIZED DUAL CHESS-CLOCK MODE --------
  const s = clockState;
  const concedePreview = Math.round(previewConcedeBurn(s));
  const snatchPreview = Math.round(previewSnatchBurn(s));
  const currentZonePts = pointsForZone(s.currentZone, s.config);
  const liveBankA =
    !s.isOt && s.offense === 'A' && s.phase === 'live_inning'
      ? Math.max(0, s.bankSeconds.A - s.inningElapsedSeconds)
      : s.bankSeconds.A;
  const liveBankB =
    !s.isOt && s.offense === 'B' && s.phase === 'live_inning'
      ? Math.max(0, s.bankSeconds.B - s.inningElapsedSeconds)
      : s.bankSeconds.B;
  const isInningInteractive = s.phase === 'live_inning' || s.phase === 'paused';

  return (
    <div>
      {/* Top runner utility bar */}
      <div className="space-between mb-3">
        <div className="row">
          <button className="btn btn-sm" onClick={onBackToLobby}>
            <ArrowLeft size={14} /> Lobby
          </button>
          <span className="badge badge-lime">{ruleset.name}</span>
          <span className="badge mono">
            {s.config.endMode === 'race_to'
              ? `RACE TO ${s.config.targetPoints}`
              : 'BANK EXHAUSTION'}
          </span>
          {s.isOt && (
            <span className="badge badge-amber">
              EXTRA INNINGS OT · PAIR {s.otPairIndex} · FASTEST WINS
            </span>
          )}
        </div>
        <div className="row">
          <button
            className="btn btn-sm"
            onClick={() => setSoundOn((v) => !v)}
            title="Toggle Web Audio PA airhorn & countdowns"
          >
            {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {soundOn ? 'Horn On' : 'Muted'}
          </button>
          <button
            className="btn btn-sm"
            onClick={handleUndo}
            disabled={history.length === 0}
          >
            <Undo2 size={14} /> Undo
          </button>
          <button className="btn btn-sm" onClick={handleResetClock}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </div>

      {/* Dual Chess Clocks Grid */}
      <div className="clock-grid">
        {/* Team A Clock */}
        <div
          className={`clock-panel ${
            s.offense === 'A' && s.phase === 'live_inning' ? 'active-a' : ''
          }`}
        >
          <div>
            <div className="space-between mb-2">
              <span className="fw-bold text-lime" style={{ fontSize: '1.05rem' }}>
                TEAM A
              </span>
              <span className={`badge ${s.offense === 'A' ? 'badge-lime' : ''}`}>
                {s.offense === 'A' ? 'OFFENSE · CARRIES FLAG' : 'DEFENSE'}
              </span>
            </div>
            <div className="text-xs text-dim mb-3">{teamANames}</div>
          </div>

          <div>
            <div className="stat-label">
              {s.isOt ? 'OT Inning Clock' : 'Offensive Bank'}
            </div>
            <div
              className="clock-digits"
              style={{
                color:
                  s.bankSeconds.A <= 30 && !s.isOt ? 'var(--red)' : 'var(--lime)',
              }}
            >
              {s.isOt && s.offense === 'A'
                ? formatClockPrecise(s.inningElapsedSeconds)
                : formatClock(liveBankA)}
            </div>
          </div>

          <div className="space-between mt-3">
            <div>
              <div className="stat-label">Score</div>
              <div className="mono fw-bold" style={{ fontSize: '2.2rem', lineHeight: 1.1 }}>
                {s.score.A}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="text-xs text-dim mono">
                Hangs {s.stats.teamA.wallHangs} · Snatches {s.stats.teamA.snatches}
              </div>
              {s.pendingBodyPulls.A > 0 && (
                <span className="badge badge-red mt-2">
                  -{s.pendingBodyPulls.A} Body Pull
                </span>
              )}
              {s.otPreviousHalf?.offense === 'A' && (
                <div className="text-xs text-amber mono mt-2">
                  OT: {s.otPreviousHalf.points} pts in{' '}
                  {formatClockPrecise(s.otPreviousHalf.elapsedSeconds)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center Inning / Cap / Pit Break Timer */}
        <div className="clock-center">
          <div className="stat-label">
            {s.phase === 'match_over'
              ? 'MATCH COMPLETE'
              : s.phase === 'pit_break'
                ? 'PIT BREAK'
                : s.phase === 'paused'
                  ? 'REF CHECK PAUSED'
                  : s.isOt
                    ? `OT PAIR ${s.otPairIndex}`
                    : `INNING ${s.inningNumber}`}
          </div>

          <div
            className="mono fw-bold"
            style={{
              fontSize: '2.8rem',
              lineHeight: 1.15,
              margin: '6px 0',
              color:
                s.phase === 'pit_break'
                  ? 'var(--amber)'
                  : s.phase === 'paused'
                    ? 'var(--red)'
                    : s.inningCapRemaining <= 15
                      ? 'var(--red)'
                      : 'var(--text)',
            }}
          >
            {s.phase === 'pit_break'
              ? formatClock(s.pitBreakRemaining)
              : s.isOt && s.phase === 'live_inning'
                ? formatClockPrecise(s.inningElapsedSeconds)
                : formatClock(s.inningCapRemaining)}
          </div>

          <div className="text-xs text-muted mb-3">
            {s.phase === 'pit_break'
              ? `Next Offense: Team ${s.offense}`
              : s.phase === 'match_over'
                ? s.winReason
                : `Elapsed: ${formatClockPrecise(s.inningElapsedSeconds)} · Min ${s.config.roundMinBurnSeconds}s`}
          </div>

          {s.phase === 'pre_match' && (
            <button
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              onClick={() => dispatch({ type: 'START_INNING' }, () => playAirhorn(420))}
            >
              <Play size={18} /> Start Inning 1
            </button>
          )}

          {s.phase === 'pit_break' && (
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => dispatch({ type: 'SKIP_PIT_BREAK' }, () => playAirhorn(380))}
            >
              <SkipForward size={16} /> Start Team {s.offense} Offense
            </button>
          )}

          {s.phase === 'live_inning' && (
            <button
              className="btn btn-red"
              style={{ width: '100%' }}
              onClick={() => dispatch({ type: 'PAUSE' }, () => playBeep(420, 160))}
            >
              <Pause size={16} /> Ref Check / Pause
            </button>
          )}

          {s.phase === 'paused' && (
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => dispatch({ type: 'RESUME' }, () => playAirhorn(280))}
            >
              <Play size={16} /> Resume Clock
            </button>
          )}

          {s.phase === 'live_inning' && (
            <button
              className="btn btn-sm mt-2"
              style={{ width: '100%' }}
              onClick={() => dispatch({ type: 'TICK', dtSeconds: 15 })}
              title="Demo shortcut: advance inning clock +15s"
            >
              <FastForward size={12} /> +15s (Demo Skip)
            </button>
          )}
        </div>

        {/* Team B Clock */}
        <div
          className={`clock-panel ${
            s.offense === 'B' && s.phase === 'live_inning' ? 'active-b' : ''
          }`}
        >
          <div>
            <div className="space-between mb-2">
              <span className="fw-bold text-cyan" style={{ fontSize: '1.05rem' }}>
                TEAM B
              </span>
              <span className={`badge ${s.offense === 'B' ? 'badge-cyan' : ''}`}>
                {s.offense === 'B' ? 'OFFENSE · CARRIES FLAG' : 'DEFENSE'}
              </span>
            </div>
            <div className="text-xs text-dim mb-3">{teamBNames}</div>
          </div>

          <div>
            <div className="stat-label">
              {s.isOt ? 'OT Inning Clock' : 'Offensive Bank'}
            </div>
            <div
              className="clock-digits"
              style={{
                color:
                  s.bankSeconds.B <= 30 && !s.isOt ? 'var(--red)' : 'var(--cyan)',
              }}
            >
              {s.isOt && s.offense === 'B'
                ? formatClockPrecise(s.inningElapsedSeconds)
                : formatClock(liveBankB)}
            </div>
          </div>

          <div className="space-between mt-3">
            <div>
              <div className="stat-label">Score</div>
              <div className="mono fw-bold" style={{ fontSize: '2.2rem', lineHeight: 1.1 }}>
                {s.score.B}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="text-xs text-dim mono">
                Hangs {s.stats.teamB.wallHangs} · Snatches {s.stats.teamB.snatches}
              </div>
              {s.pendingBodyPulls.B > 0 && (
                <span className="badge badge-red mt-2">
                  -{s.pendingBodyPulls.B} Body Pull
                </span>
              )}
              {s.otPreviousHalf?.offense === 'B' && (
                <div className="text-xs text-amber mono mt-2">
                  OT: {s.otPreviousHalf.points} pts in{' '}
                  {formatClockPrecise(s.otPreviousHalf.elapsedSeconds)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Match Over Banner */}
      {s.phase === 'match_over' && s.winner && (
        <div
          className="card mb-4"
          style={{
            borderColor: 'var(--lime)',
            background: 'linear-gradient(135deg, #16220f, #11181e)',
            textAlign: 'center',
          }}
        >
          <Trophy size={32} className="text-lime" />
          <h2 style={{ margin: '8px 0 4px', fontSize: '1.6rem' }}>
            Team {s.winner} Wins! ({s.score.A} – {s.score.B})
          </h2>
          <p className="text-muted mb-4">{s.winReason}</p>
          {committed ? (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="badge badge-lime" style={{ padding: '8px 14px', fontSize: '0.88rem' }}>
                <CheckCircle2 size={16} /> Saved to OpenSkill MMR Ledger!
              </span>
              <button className="btn btn-primary" onClick={onBackToLobby}>
                Next Balanced Match
              </button>
            </div>
          ) : (
            <button
              className="btn btn-primary btn-lg"
              onClick={handleSaveFlagRushResult}
            >
              <CheckCircle2 size={18} /> Commit Result &amp; Update OpenSkill MMR
            </button>
          )}
        </div>
      )}

      {/* Live Territory Tracker + Outdoor-Readable Action Pad */}
      {s.phase !== 'match_over' && (
        <div className="card mb-4">
          {/* Territory Zone Selector (NSL Harmonized) */}
          <div className="space-between mb-2">
            <span className="stat-label">
              Flag Territory Progress · Team {s.offense} Carrying Flag (Direct Handoff Only · No Throws)
            </span>
            <span className="text-xs text-dim mono">
              Current Zone Lock: Z{s.currentZone} (+{currentZonePts} pts on Snatch/Cap)
            </span>
          </div>
          <div className="action-pad mb-4">
            {ZONES.map((item) => {
              const active = s.currentZone === item.z;
              return (
                <button
                  key={item.z}
                  className={`btn ${active ? 'btn-cyan' : ''}`}
                  disabled={!isInningInteractive}
                  onClick={() => dispatch({ type: 'SET_ZONE', zone: item.z }, () => playBeep(520 + item.z * 110, 75, 0.12))}
                >
                  {item.label} ({item.ptsLabel})
                </button>
              );
            })}
          </div>

          <div className="divider" />

          <div className="space-between mb-3">
            <span className="stat-label">End-Inning &amp; Officiating Actions</span>
            <span className="text-xs text-dim mono">
              Snatch burn: {formatClock(snatchPreview)} (+{s.config.snatchBurnPenaltySeconds}s turnover) · Concede burn: {formatClock(concedePreview)} (+{s.config.concedePenaltySeconds}s, 0 pts)
            </span>
          </div>

          <div className="action-pad">
            <button
              className="btn btn-primary btn-lg"
              disabled={!isInningInteractive}
              onClick={() => dispatch({ type: 'WALL_HANG' }, () => playAirhorn(520))}
            >
              <Zap size={18} /> Wall Hang (+{s.config.wallHangPoints})
            </button>

            <button
              className="btn btn-cyan btn-lg"
              disabled={!isInningInteractive}
              onClick={() => dispatch({ type: 'SNATCH' }, () => playGoalChime())}
            >
              <ShieldAlert size={18} /> Snatch (Z{s.currentZone} · -{snatchPreview}s)
            </button>

            <button
              className="btn btn-amber btn-lg"
              disabled={!isInningInteractive}
              onClick={() => dispatch({ type: 'CONCEDE' }, () => playBeep(240, 260))}
            >
              Concede (0 pts · -{concedePreview}s)
            </button>

            <button
              className="btn btn-red btn-lg"
              onClick={() => {
                setFoulTeam(oppositeSide(s.offense));
                setShowFoulPanel((v) => !v);
              }}
            >
              <AlertTriangle size={18} /> NXL Foul
            </button>
          </div>

          {showFoulPanel && (
            <div
              className="card mt-3"
              style={{ background: 'var(--bg-elev)', borderColor: 'var(--red)' }}
            >
              <div className="grid-3" style={{ alignItems: 'end' }}>
                <div>
                  <label className="field-label">Offending Team</label>
                  <select
                    className="select"
                    style={{ width: '100%' }}
                    value={foulTeam}
                    onChange={(e) => setFoulTeam(e.target.value as TeamSide)}
                  >
                    <option value="A">
                      Team A ({s.offense === 'A' ? 'Offense +clock pen' : 'Defense -credit to O'})
                    </option>
                    <option value="B">
                      Team B ({s.offense === 'B' ? 'Offense +clock pen' : 'Defense -credit to O'})
                    </option>
                  </select>
                </div>
                <div>
                  <label className="field-label">NXL Severity</label>
                  <select
                    className="select"
                    style={{ width: '100%' }}
                    value={foulSeverity}
                    onChange={(e) => setFoulSeverity(e.target.value as FoulSeverity)}
                  >
                    {(['minor', 'major', 'gross_major'] as FoulSeverity[]).map((sev) => (
                      <option key={sev} value={sev}>
                        {NXL_FOUL_RULES[sev].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="row">
                  <button
                    className="btn btn-red"
                    style={{ flex: 1 }}
                    onClick={() => {
                      dispatch(
                        {
                          type: 'NXL_FOUL',
                          team: foulTeam,
                          severity: foulSeverity,
                          goalLineAwardHang:
                            goalLineAwardHang && foulTeam !== s.offense,
                        },
                        () => playFoulBuzz()
                      );
                      setGoalLineAwardHang(false);
                      setShowFoulPanel(false);
                    }}
                  >
                    Assess NXL Foul
                  </button>
                </div>
              </div>
              {foulTeam !== s.offense && (
                <label className="row text-sm mt-2" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={goalLineAwardHang}
                    onChange={(e) => setGoalLineAwardHang(e.target.checked)}
                  />
                  Flagrant foul denied clean Wall Hang — award +{s.config.wallHangPoints} pts immediately
                </label>
              )}
            </div>
          )}
        </div>
      )}

      {/* Event Log & Inning Table */}
      <div className="grid-2">
        <div className="card">
          <h3 className="card-title mb-3">Live Event Log</h3>
          <div
            style={{
              maxHeight: 230,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column-reverse',
              gap: 6,
            }}
          >
            {s.eventSummary.map((line, i) => (
              <div
                key={i}
                className="text-xs mono"
                style={{
                  padding: '6px 9px',
                  borderRadius: 6,
                  background: 'var(--bg-elev)',
                  border: '1px solid var(--border)',
                }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="card-title mb-3">Inning Breakdown</h3>
          {s.innings.length === 0 ? (
            <p className="text-sm text-muted">
              No innings completed yet. Start Inning 1 to begin live tracking.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Inn</th>
                    <th>Off</th>
                    <th>Outcome</th>
                    <th>Zone</th>
                    <th>Pts</th>
                    <th>Played</th>
                    <th>Burned</th>
                  </tr>
                </thead>
                <tbody>
                  {s.innings.map((inn) => (
                    <tr key={inn.inningNumber}>
                      <td className="mono">{inn.isOt ? `OT${inn.otPairIndex}` : inn.inningNumber}</td>
                      <td>
                        <span
                          className={`badge ${
                            inn.offense === 'A' ? 'badge-lime' : 'badge-cyan'
                          }`}
                        >
                          {inn.offense}
                        </span>
                      </td>
                      <td className="text-xs">{inn.outcome.replace('_', ' ')}</td>
                      <td className="mono text-xs">Z{inn.zoneReached}</td>
                      <td className="mono fw-bold">{inn.pointsScored}</td>
                      <td className="mono">{formatClockPrecise(inn.elapsedSeconds)}</td>
                      <td className="mono text-amber">
                        {inn.isOt ? 'OT' : formatClock(inn.totalBankBurned)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
