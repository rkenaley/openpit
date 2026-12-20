import { useState } from 'react';
import {
  APPA_DIVISION_ORDER,
  APPA_PRIORS,
  getPlayerRating,
  RULESET_PRESETS,
  type AppaDivision,
  type FieldInfo,
  type Player,
  type PlayerPosition,
  type RulesetDescriptor,
  type TeamAssignment,
} from '@openpit/core';
import {
  Check,
  Link2,
  MapPin,
  Play,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface ReadyUpViewProps {
  fields: FieldInfo[];
  selectedFieldId: string;
  onSelectField: (id: string) => void;
  selectedRuleset: RulesetDescriptor;
  onSelectRuleset: (id: string) => void;
  players: Player[];
  onToggleReady: (id: string) => void;
  onTogglePartyPair: (playerId: string, partyId: string | undefined) => void;
  onToggleVerified: (id: string) => void;
  onAddPlayer: (input: {
    displayName: string;
    callsign: string;
    appaDivision: AppaDivision;
    appaId?: string;
    primaryPosition: PlayerPosition;
    partyId?: string;
    isGuest?: boolean;
    lookingForSquad: boolean;
  }) => void;
  assignment: TeamAssignment | null;
  onGenerateTeams: (reroll?: boolean) => void;
  onLaunchMatch: () => void;
}

const POSITIONS: PlayerPosition[] = ['Snake', 'Dorito', 'Mid', 'Back', 'Flex', 'Mech'];

export function ReadyUpView({
  fields,
  selectedFieldId,
  onSelectField,
  selectedRuleset,
  onSelectRuleset,
  players,
  onToggleReady,
  onTogglePartyPair,
  onToggleVerified,
  onAddPlayer,
  assignment,
  onGenerateTeams,
  onLaunchMatch,
}: ReadyUpViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [name, setName] = useState('');
  const [callsign, setCallsign] = useState('');
  const [division, setDivision] = useState<AppaDivision>('REC');
  const [appaId, setAppaId] = useState('');
  const [position, setPosition] = useState<PlayerPosition>('Flex');
  const [partyCode, setPartyCode] = useState('');
  const [isGuest, setIsGuest] = useState(false);
  const [lfg, setLfg] = useState(true);

  const readyCount = players.filter((p) => p.ready).length;
  const activeField = fields.find((f) => f.id === selectedFieldId) ?? fields[0];
  const bucket = selectedRuleset.ratingBucket;

  const handleSubmitPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddPlayer({
      displayName: name.trim(),
      callsign: callsign.trim() || name.trim().split(' ')[0],
      appaDivision: division,
      appaId: appaId.trim() || undefined,
      primaryPosition: position,
      partyId: partyCode.trim() || undefined,
      isGuest,
      lookingForSquad: lfg,
    });
    setName('');
    setCallsign('');
    setAppaId('');
    setPartyCode('');
    setIsGuest(false);
    setShowAddModal(false);
  };

  const probAPct = assignment ? Math.round(assignment.predictedWinA * 100) : 50;
  const probBPct = 100 - probAPct;

  return (
    <div>
      {/* Field & Ruleset Session Banner */}
      <div className="session-banner">
        <div>
          <div className="row mb-2">
            <span className="badge badge-lime">
              <MapPin size={12} /> {activeField.name}
            </span>
            <span className="badge">
              {activeField.city}, {activeField.state}
            </span>
            {activeField.partnerBadge && (
              <span className="badge badge-cyan">OpenPit Verified Field</span>
            )}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.55rem', letterSpacing: '-0.02em' }}>
            Live Ready-Up Lobby
          </h1>
          <p className="card-sub">
            Ruleset-independent OpenSkill team maker · Seeded by optional APPA/PBLI priors · Fair bench rotation
          </p>
        </div>

        <div className="row">
          <div>
            <label className="field-label">Field</label>
            <select
              className="select"
              value={selectedFieldId}
              onChange={(e) => onSelectField(e.target.value)}
            >
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.city})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Ruleset (Any Format)</label>
            <select
              className="select"
              value={selectedRuleset.id}
              onChange={(e) => onSelectRuleset(e.target.value)}
            >
              {RULESET_PRESETS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button
            className="btn"
            style={{ marginTop: 18 }}
            onClick={() => setShowQrModal(true)}
            title="Show staging table QR check-in"
          >
            <QrCode size={16} /> QR Check-In
          </button>
        </div>
      </div>

      {/* Ruleset descriptor strip */}
      <div className="card mb-4" style={{ padding: '12px 16px' }}>
        <div className="space-between">
          <div className="row">
            <span
              className={`badge ${
                selectedRuleset.kind === 'flagrush' ? 'badge-lime' : 'badge-cyan'
              }`}
            >
              {selectedRuleset.kind === 'flagrush' ? 'DUAL CHESS CLOCK' : 'SIMPLE RESULT RUNNER'}
            </span>
            <span className="text-sm text-muted">{selectedRuleset.description}</span>
          </div>
          <span className="badge mono">
            Ladder Bucket: {selectedRuleset.ratingBucket}
          </span>
        </div>
      </div>

      {/* Main 2-column Lobby + Balanced Team Generator */}
      <div className="grid-asymmetric">
        {/* Left: Ready Queue */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Users size={18} className="text-lime" /> Ready Queue ({readyCount} / {players.length})
              </h2>
              <p className="card-sub">
                Tap checkmarks to ready up. Duo tags stay glued to the same team.
              </p>
            </div>
            <button className="btn btn-sm" onClick={() => setShowAddModal(true)}>
              <UserPlus size={14} /> Check In Player / Guest
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {players.map((p) => {
              const r = getPlayerRating(p, bucket);
              return (
                <div
                  key={p.id}
                  className={`player-row ${p.ready ? 'is-ready' : ''}`}
                >
                  <div className="row" style={{ flex: 1, minWidth: 0 }}>
                    <button
                      className={`ready-toggle ${p.ready ? 'on' : ''}`}
                      onClick={() => onToggleReady(p.id)}
                      aria-label={`Toggle ready for ${p.displayName}`}
                    >
                      {p.ready && <Check size={14} strokeWidth={3} />}
                    </button>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <span className="fw-bold" style={{ fontSize: '0.92rem' }}>
                          {p.displayName}
                        </span>
                        <span className="text-xs text-dim">“{p.callsign}”</span>
                        {p.appaVerified && (
                          <span
                            title="Organizer-verified APPA/PBLI classification"
                            className="text-cyan"
                            style={{ display: 'inline-flex', alignItems: 'center' }}
                          >
                            <ShieldCheck size={13} />
                          </span>
                        )}
                        {p.isGuest && <span className="badge">Walk-On</span>}
                      </div>
                      <div className="row mt-2" style={{ gap: 5, marginTop: 4 }}>
                        <span className="badge">
                          {APPA_PRIORS[p.appaDivision].shortLabel}
                        </span>
                        <span className="badge">{p.primaryPosition}</span>
                        {p.partyId && (
                          <span className="badge badge-amber">
                            <Link2 size={11} /> {p.partyId}
                          </span>
                        )}
                        <span className="text-xs text-dim">
                          {p.gamesToday} played today
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="row" style={{ gap: 6 }}>
                    <button
                      className="btn btn-sm"
                      title={
                        p.partyId
                          ? 'Remove duo link'
                          : 'Link into Duo-Alpha party'
                      }
                      onClick={() =>
                        onTogglePartyPair(p.id, p.partyId ? undefined : 'duo-alpha')
                      }
                    >
                      <Link2 size={12} />
                    </button>
                    <button
                      className="btn btn-sm"
                      title="Toggle APPA verification badge"
                      onClick={() => onToggleVerified(p.id)}
                    >
                      <ShieldCheck size={12} />
                    </button>
                    <div style={{ textAlign: 'right', minWidth: 66 }}>
                      <div className="mono fw-bold text-lime" style={{ fontSize: '0.95rem' }}>
                        {r.mmr}
                      </div>
                      <div className="text-xs text-dim mono">
                        ±{Math.round(r.sigma * 32)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Balanced Teams Output */}
        <div className="card" style={{ position: 'sticky', top: 76 }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Shuffle size={18} className="text-cyan" /> Balanced Matchmaker
              </h2>
              <p className="card-sub">
                Optimizes OpenSkill <span className="mono">predictWin</span> toward 50% / 50%
              </p>
            </div>
            <div className="row">
              <button
                className="btn btn-sm"
                onClick={() => onGenerateTeams(true)}
                disabled={readyCount < 2}
              >
                <RefreshCw size={13} /> Alt Split
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => onGenerateTeams(false)}
                disabled={readyCount < 2}
              >
                Balance Teams
              </button>
            </div>
          </div>

          {!assignment ? (
            <div
              style={{
                padding: '38px 18px',
                textAlign: 'center',
                border: '1px dashed var(--border-strong)',
                borderRadius: 12,
              }}
            >
              <Shuffle size={28} className="text-dim" />
              <p className="text-muted mt-2">
                Click <strong>Balance Teams</strong> to partition {readyCount} ready players into the fairest possible match.
              </p>
            </div>
          ) : (
            <>
              {/* Predicted Balance Meter */}
              <div className="balance-bar-wrap">
                <div className="space-between mb-2">
                  <span className="mono fw-bold text-lime">
                    Team A · {probAPct}%
                  </span>
                  <span
                    className={`badge ${
                      assignment.balanceScore >= 90
                        ? 'badge-lime'
                        : assignment.balanceScore >= 78
                          ? 'badge-cyan'
                          : 'badge-amber'
                    }`}
                  >
                    {assignment.balanceLabel} · {assignment.balanceScore}/100
                  </span>
                  <span className="mono fw-bold text-cyan">
                    {probBPct}% · Team B
                  </span>
                </div>
                <div className="balance-bar">
                  <div className="balance-bar-a" style={{ width: `${probAPct}%` }} />
                  <div className="balance-bar-b" style={{ width: `${probBPct}%` }} />
                </div>
                {assignment.note && (
                  <p className="text-xs text-amber mt-2">{assignment.note}</p>
                )}
              </div>

              <div className="grid-2">
                <div className="team-card team-a">
                  <div className="space-between mb-2">
                    <span className="fw-bold text-lime">
                      TEAM A ({assignment.teamA.length})
                    </span>
                    <span className="text-xs text-dim mono">
                      Avg{' '}
                      {Math.round(
                        assignment.teamA.reduce(
                          (s, p) => s + getPlayerRating(p, bucket).mmr,
                          0
                        ) / Math.max(1, assignment.teamA.length)
                      )}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {assignment.teamA.map((p) => {
                      const r = getPlayerRating(p, bucket);
                      return (
                        <div key={p.id} className="space-between text-sm">
                          <span>
                            {p.callsign}{' '}
                            <span className="text-xs text-dim">
                              ({APPA_PRIORS[p.appaDivision].shortLabel})
                            </span>
                            {p.partyId && (
                              <span className="text-xs text-amber"> ★</span>
                            )}
                          </span>
                          <span className="mono text-lime">{r.mmr}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="team-card team-b">
                  <div className="space-between mb-2">
                    <span className="fw-bold text-cyan">
                      TEAM B ({assignment.teamB.length})
                    </span>
                    <span className="text-xs text-dim mono">
                      Avg{' '}
                      {Math.round(
                        assignment.teamB.reduce(
                          (s, p) => s + getPlayerRating(p, bucket).mmr,
                          0
                        ) / Math.max(1, assignment.teamB.length)
                      )}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {assignment.teamB.map((p) => {
                      const r = getPlayerRating(p, bucket);
                      return (
                        <div key={p.id} className="space-between text-sm">
                          <span>
                            {p.callsign}{' '}
                            <span className="text-xs text-dim">
                              ({APPA_PRIORS[p.appaDivision].shortLabel})
                            </span>
                            {p.partyId && (
                              <span className="text-xs text-amber"> ★</span>
                            )}
                          </span>
                          <span className="mono text-cyan">{r.mmr}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {assignment.bench.length > 0 && (
                <div className="card mt-3" style={{ padding: '10px 12px' }}>
                  <div className="text-xs fw-bold text-muted mb-2">
                    ON DECK / BENCH ({assignment.bench.length}) — plays next automatically
                  </div>
                  <div className="row">
                    {assignment.bench.map((p) => (
                      <span key={p.id} className="badge">
                        {p.callsign} · {p.gamesToday}g
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                className="btn btn-primary btn-lg mt-4"
                style={{ width: '100%' }}
                onClick={onLaunchMatch}
                disabled={assignment.teamA.length === 0 || assignment.teamB.length === 0}
              >
                <Play size={18} /> Launch {selectedRuleset.shortName} Match
              </button>
              <p className="text-xs text-dim" style={{ textAlign: 'center', marginTop: 8 }}>
                {selectedRuleset.kind === 'flagrush'
                  ? 'Opens live Dual Chess-Clock Runner with horn audio & NXL fouls'
                  : 'Opens 30-second Simple Result Logger (W/L/Tie) for instant turnaround'}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Add Player / Walk-On Guest Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="space-between mb-3">
              <h3 style={{ margin: 0 }}>Check In Player / Walk-On</h3>
              <button className="btn btn-sm" onClick={() => setShowAddModal(false)}>
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleSubmitPlayer} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-2">
                <div>
                  <label className="field-label">Full Name *</label>
                  <input
                    className="input"
                    style={{ width: '100%' }}
                    placeholder="e.g. Tyler Vance"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="field-label">Callsign</label>
                  <input
                    className="input"
                    style={{ width: '100%' }}
                    placeholder="e.g. Clutch"
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div>
                  <label className="field-label">APPA / PBLI Seed Division</label>
                  <select
                    className="select"
                    style={{ width: '100%' }}
                    value={division}
                    onChange={(e) => setDivision(e.target.value as AppaDivision)}
                  >
                    {APPA_DIVISION_ORDER.map((d) => (
                      <option key={d} value={d}>
                        {APPA_PRIORS[d].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">Position</label>
                  <select
                    className="select"
                    style={{ width: '100%' }}
                    value={position}
                    onChange={(e) => setPosition(e.target.value as PlayerPosition)}
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div>
                  <label className="field-label">APPA/PBLI ID (Optional)</label>
                  <input
                    className="input"
                    style={{ width: '100%' }}
                    placeholder="APPA-xxxxxx"
                    value={appaId}
                    onChange={(e) => setAppaId(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Duo / Party Code (Optional)</label>
                  <input
                    className="input"
                    style={{ width: '100%' }}
                    placeholder="e.g. duo-beta"
                    value={partyCode}
                    onChange={(e) => setPartyCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="row" style={{ gap: 16 }}>
                <label className="row text-sm" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isGuest}
                    onChange={(e) => setIsGuest(e.target.checked)}
                  />
                  Walk-On Guest (no phone needed)
                </label>
                <label className="row text-sm" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={lfg}
                    onChange={(e) => setLfg(e.target.checked)}
                  />
                  Looking for Squad
                </label>
              </div>
              <p className="text-xs text-dim" style={{ margin: 0 }}>
                APPA/PBLI division only seeds initial OpenSkill (μ, σ). After 5–10 local matches, real win/loss history takes over.
              </p>
              <button type="submit" className="btn btn-primary btn-lg">
                Add to Ready Queue
              </button>
            </form>
          </div>
        </div>
      )}

      {/* QR Staging Table Check-In Modal (mocked SVG pattern for offline pitch demo) */}
      {showQrModal && (
        <div className="modal-backdrop" onClick={() => setShowQrModal(false)}>
          <div className="modal-box" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="space-between mb-3">
              <h3 style={{ margin: 0 }}>Staging Table QR Check-In</h3>
              <button className="btn btn-sm" onClick={() => setShowQrModal(false)}>
                <X size={14} />
              </button>
            </div>
            <div
              style={{
                background: '#ffffff',
                padding: 18,
                borderRadius: 12,
                display: 'inline-block',
                margin: '10px auto',
              }}
            >
              <QrCode size={170} color="#0b0e11" strokeWidth={1.6} />
            </div>
            <div className="mono fw-bold text-lime" style={{ fontSize: '1.1rem' }}>
              {activeField.name}
            </div>
            <p className="text-sm text-muted">
              Scan at the field staging table to jump into the <strong>{selectedRuleset.shortName}</strong> ready-up lobby. Works offline on local field Wi-Fi in production.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
