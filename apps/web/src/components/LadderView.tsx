import { useState } from 'react';
import {
  APPA_PRIORS,
  computeTeammateChemistry,
  getPlayerRating,
  RULESET_PRESETS,
  type FieldInfo,
  type MatchRecord,
  type Player,
} from '@openpit/core';
import {
  Download,
  Flame,
  History,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';

interface LadderViewProps {
  players: Player[];
  matches: MatchRecord[];
  fields: FieldInfo[];
  activeBucket: string;
  onResetDemoData: () => void;
}

const BUCKET_OPTIONS = Array.from(
  new Map(
    RULESET_PRESETS.map((r) => [r.ratingBucket, r.shortName])
  ).entries()
);

export function LadderView({
  players,
  matches,
  fields,
  activeBucket,
  onResetDemoData,
}: LadderViewProps) {
  const [bucket, setBucket] = useState(activeBucket);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(players[0]?.id ?? '');
  const [subTab, setSubTab] = useState<'ladder' | 'lfg' | 'history'>('ladder');

  const ranked = [...players].sort(
    (a, b) => getPlayerRating(b, bucket).mmr - getPlayerRating(a, bucket).mmr
  );

  const lfgPlayers = players.filter((p) => p.lookingForSquad);
  const byId = new Map(players.map((p) => [p.id, p]));
  const fieldById = new Map(fields.map((f) => [f.id, f]));

  const selectedPlayer = byId.get(selectedPlayerId) ?? ranked[0];
  const chemistry = selectedPlayer
    ? computeTeammateChemistry(selectedPlayer.id, matches, players)
    : [];

  const exportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), players, matches }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'openpit-ledger.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const headers = [
      'MatchID',
      'Timestamp',
      'Field',
      'Ruleset',
      'Winner',
      'ScoreA',
      'ScoreB',
      'PredictedWinA',
      'DurationS',
      'WinReason',
    ];
    const rows = matches.map((m) => [
      m.id,
      m.timestamp,
      fieldById.get(m.fieldId)?.name ?? m.fieldId,
      m.rulesetId,
      m.winner,
      m.scoreA,
      m.scoreB,
      m.predictedWinA,
      m.durationSeconds,
      `"${(m.winReason ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'openpit-matches.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="session-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Ladder, Social Hub &amp; Ledger</h1>
          <p className="card-sub">
            OpenSkill conservative MMR (<span className="mono">μ − 3σ</span>) separated cleanly by ruleset · Built-in LFG &amp; chemistry tracking
          </p>
        </div>
        <div className="row">
          <button
            className={`btn btn-sm ${subTab === 'ladder' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('ladder')}
          >
            <Trophy size={14} /> MMR Ladder
          </button>
          <button
            className={`btn btn-sm ${subTab === 'lfg' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('lfg')}
          >
            <Users size={14} /> Find a Squad ({lfgPlayers.length})
          </button>
          <button
            className={`btn btn-sm ${subTab === 'history' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('history')}
          >
            <History size={14} /> Match Ledger ({matches.length})
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid-3 mb-4">
        <div className="stat-tile">
          <div className="stat-label">Verified / Checked-In Players</div>
          <div className="stat-value text-lime">{players.length}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Logged Matches (Append-Only)</div>
          <div className="stat-value text-cyan">{matches.length}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Free Agents Looking for Squad</div>
          <div className="stat-value text-amber">{lfgPlayers.length}</div>
        </div>
      </div>

      {subTab === 'ladder' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Trophy size={18} className="text-lime" /> Regional Ladder
            </h2>
            <div className="row">
              <label className="field-label" style={{ margin: 0 }}>
                Format Bucket
              </label>
              <select
                className="select"
                value={bucket}
                onChange={(e) => setBucket(e.target.value)}
              >
                {BUCKET_OPTIONS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label} ({id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th>APPA Seed</th>
                  <th>Pos</th>
                  <th>
                    MMR (<span style={{ textTransform: 'none' }}>±σ</span>)
                  </th>
                  <th>W–L–T</th>
                  <th>PPM (Off)</th>
                  <th>Avg Hold (D)</th>
                  <th>Calibration</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((p, idx) => {
                  const r = getPlayerRating(p, bucket);
                  const ppm =
                    r.offensiveSeconds > 0
                      ? ((r.offensivePoints / r.offensiveSeconds) * 60).toFixed(2)
                      : '—';
                  const gamesWithD = r.matchesPlayed || 0;
                  const avgHold =
                    r.defensiveSecondsHeld > 0 && gamesWithD > 0
                      ? `${Math.round(r.defensiveSecondsHeld / gamesWithD)}s/m`
                      : '—';
                  const calPct = Math.min(100, Math.round((r.matchesPlayed / 10) * 100));

                  return (
                    <tr
                      key={p.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedPlayerId(p.id);
                        setSubTab('lfg');
                      }}
                    >
                      <td className="mono text-dim">{idx + 1}</td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <span className="fw-bold">{p.displayName}</span>
                          <span className="text-xs text-dim">“{p.callsign}”</span>
                          {p.appaVerified && (
                            <ShieldCheck size={13} className="text-cyan" />
                          )}
                          {r.streak >= 2 && (
                            <span className="badge badge-amber">
                              <Flame size={10} /> {r.streak}W
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="badge">
                          {APPA_PRIORS[p.appaDivision].shortLabel}
                        </span>
                      </td>
                      <td className="text-xs text-muted">{p.primaryPosition}</td>
                      <td className="mono">
                        <span className="fw-bold text-lime">{r.mmr}</span>{' '}
                        <span className="text-xs text-dim">±{Math.round(r.sigma * 32)}</span>
                      </td>
                      <td className="mono">
                        {r.wins}–{r.losses}–{r.ties}
                      </td>
                      <td className="mono text-cyan">{ppm}</td>
                      <td className="mono">{avgHold}</td>
                      <td style={{ minWidth: 110 }}>
                        <div
                          style={{
                            height: 6,
                            borderRadius: 99,
                            background: 'var(--bg-elev)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${calPct}%`,
                              height: '100%',
                              background: calPct >= 100 ? 'var(--lime)' : 'var(--amber)',
                            }}
                          />
                        </div>
                        <div className="text-xs text-dim mono">
                          {r.matchesPlayed}/10 games
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'lfg' && (
        <div className="grid-asymmetric">
          <div className="card">
            <h2 className="card-title mb-3">
              <Users size={18} className="text-amber" /> Free Agents &amp; Tournament Funnel
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {lfgPlayers.map((p) => {
                const r = getPlayerRating(p, bucket);
                return (
                  <div
                    key={p.id}
                    className="player-row"
                    style={{
                      cursor: 'pointer',
                      borderColor:
                        selectedPlayer?.id === p.id ? 'var(--lime)' : undefined,
                    }}
                    onClick={() => setSelectedPlayerId(p.id)}
                  >
                    <div>
                      <div className="row" style={{ gap: 6 }}>
                        <span className="fw-bold">{p.displayName}</span>
                        <span className="badge badge-lime">
                          {APPA_PRIORS[p.appaDivision].shortLabel}
                        </span>
                        <span className="badge">{p.primaryPosition}</span>
                        <span className="badge badge-amber">LFG</span>
                      </div>
                      <p className="text-sm text-muted" style={{ margin: '5px 0 0' }}>
                        {p.lfgNote || 'Available for local pickup & tournament tryouts.'}
                      </p>
                    </div>
                    <div className="mono fw-bold text-lime">{r.mmr}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h2 className="card-title mb-2">Teammate Chemistry</h2>
            {selectedPlayer ? (
              <>
                <p className="card-sub mb-3">
                  Who <strong>{selectedPlayer.displayName}</strong> (“{selectedPlayer.callsign}”) wins with most across logged sessions.
                </p>
                {chemistry.length === 0 ? (
                  <p className="text-sm text-dim">
                    Play matches with {selectedPlayer.callsign} to build chemistry history.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {chemistry.slice(0, 6).map((c) => (
                      <div key={c.partner.id} className="player-row">
                        <div>
                          <span className="fw-bold">{c.partner.displayName}</span>{' '}
                          <span className="text-xs text-dim">({c.partner.primaryPosition})</span>
                        </div>
                        <div className="mono text-sm">
                          <span className="text-lime fw-bold">{c.winRate}%</span>{' '}
                          <span className="text-dim">
                            ({c.wins}/{c.games})
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <History size={18} className="text-cyan" /> Append-Only Match Ledger
              </h2>
              <p className="card-sub">
                Transparent, exportable JSON/CSV data for rule balancing, anti-smurf audits, and research.
              </p>
            </div>
            <div className="row">
              <button className="btn btn-sm" onClick={exportCsv}>
                <Download size={13} /> Export CSV
              </button>
              <button className="btn btn-sm" onClick={exportJson}>
                <Download size={13} /> Export JSON
              </button>
              <button className="btn btn-sm btn-red" onClick={onResetDemoData}>
                <RotateCcw size={13} /> Reset Demo
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[...matches].reverse().map((m) => (
              <div
                key={m.id}
                className="player-row"
                style={{ flexDirection: 'column', alignItems: 'stretch' }}
              >
                <div className="space-between">
                  <div className="row">
                    <span
                      className={`badge ${
                        m.winner === 'A'
                          ? 'badge-lime'
                          : m.winner === 'B'
                            ? 'badge-cyan'
                            : ''
                      }`}
                    >
                      {m.winner === 'TIE' ? 'TIE' : `TEAM ${m.winner} WON`}
                    </span>
                    <span className="fw-bold mono">
                      {m.scoreA} – {m.scoreB}
                    </span>
                    <span className="badge">{m.rulesetId}</span>
                    <span className="text-xs text-dim">
                      {fieldById.get(m.fieldId)?.name ?? m.fieldId}
                    </span>
                  </div>
                  <span className="text-xs text-dim mono">
                    Pred A: {Math.round(m.predictedWinA * 100)}%
                  </span>
                </div>
                <div className="grid-2 mt-2 text-xs text-muted">
                  <div>
                    <span className="text-lime fw-bold">A:</span>{' '}
                    {m.teamAIds.map((id) => byId.get(id)?.callsign ?? id).join(', ')}
                  </div>
                  <div>
                    <span className="text-cyan fw-bold">B:</span>{' '}
                    {m.teamBIds.map((id) => byId.get(id)?.callsign ?? id).join(', ')}
                  </div>
                </div>
                {m.winReason && (
                  <div className="text-xs text-amber mt-2">{m.winReason}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
