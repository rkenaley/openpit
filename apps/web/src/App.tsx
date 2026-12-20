import { useEffect, useMemo, useState } from 'react';
import {
  applyMatchResult,
  BRAND,
  createSeededRating,
  generateBalancedTeams,
  getRulesetById,
  type AppaDivision,
  type MatchRecord,
  type MatchStatsDelta,
  type Player,
  type PlayerPosition,
  type TeamAssignment,
  type TeamSide,
} from '@openpit/core';
import {
  Presentation,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { createInitialSeed, SEED_FIELDS } from './data/seed';
import { ReadyUpView } from './components/ReadyUpView';
import { MatchRunnerView } from './components/MatchRunnerView';
import { LadderView } from './components/LadderView';
import { PitchDeckView } from './components/PitchDeckView';

type Tab = 'lobby' | 'runner' | 'ladder' | 'pitch';

const STORAGE_KEY = 'openpit_state_v2';

interface PersistedState {
  players: Player[];
  matches: MatchRecord[];
  roundCounter: number;
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.players) && parsed.players.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const seed = createInitialSeed();
  return {
    players: seed.players,
    matches: seed.matches,
    roundCounter: seed.matches.length + 1,
  };
}

export function App() {
  const [tab, setTab] = useState<Tab>('lobby');
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [selectedFieldId, setSelectedFieldId] = useState(SEED_FIELDS[0].id);
  const [selectedRulesetId, setSelectedRulesetId] = useState('flagrush-5v5');
  const [jitter, setJitter] = useState(0);
  const [assignment, setAssignment] = useState<TeamAssignment | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedRuleset = useMemo(
    () => getRulesetById(selectedRulesetId),
    [selectedRulesetId]
  );

  // Persist offline automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage quota fallback
    }
  }, [state]);

  // Auto-generate balanced teams on initial load or ruleset change
  useEffect(() => {
    setAssignment(
      generateBalancedTeams(state.players, selectedRuleset, { seedJitter: 0 })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRulesetId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleToggleReady = (id: string) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === id ? { ...p, ready: !p.ready } : p
      ),
    }));
  };

  const handleTogglePartyPair = (
    playerId: string,
    partyId: string | undefined
  ) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, partyId } : p
      ),
    }));
  };

  const handleToggleVerified = (id: string) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === id ? { ...p, appaVerified: !p.appaVerified } : p
      ),
    }));
  };

  const handleAddPlayer = (input: {
    displayName: string;
    callsign: string;
    appaDivision: AppaDivision;
    appaId?: string;
    primaryPosition: PlayerPosition;
    partyId?: string;
    isGuest?: boolean;
    lookingForSquad: boolean;
  }) => {
    const id = `p-${Date.now()}`;
    const newPlayer: Player = {
      id,
      displayName: input.displayName,
      callsign: input.callsign,
      appaId: input.appaId,
      appaDivision: input.appaDivision,
      appaVerified: false,
      primaryPosition: input.primaryPosition,
      partyId: input.partyId,
      isGuest: input.isGuest,
      lookingForSquad: input.lookingForSquad,
      homeFieldId: selectedFieldId,
      ready: true,
      lastPlayedRound: 0,
      gamesToday: 0,
      ratings: {
        [selectedRuleset.ratingBucket]: createSeededRating(
          input.appaDivision,
          false
        ),
      },
    };
    setState((prev) => ({ ...prev, players: [...prev.players, newPlayer] }));
    showToast(`${input.displayName} checked into Ready Queue!`);
  };

  const handleGenerateTeams = (reroll = false) => {
    const nextJitter = reroll ? jitter + 1 : 0;
    setJitter(nextJitter);
    const next = generateBalancedTeams(state.players, selectedRuleset, {
      seedJitter: nextJitter,
    });
    setAssignment(next);
    showToast(
      `Teams balanced · ${Math.round(next.predictedWinA * 100)}% / ${Math.round(
        (1 - next.predictedWinA) * 100
      )}% (${next.balanceLabel})`
    );
  };

  const handleCommitMatch = (payload: {
    scoreA: number;
    scoreB: number;
    winner: TeamSide | 'TIE';
    durationSeconds: number;
    otPairsPlayed?: number;
    winReason?: string;
    flagRushStats?: MatchStatsDelta;
    eventsSummary?: string[];
  }) => {
    if (!assignment) return;
    const matchId = `m-${Date.now()}`;
    const { updatedPlayers, matchRecord } = applyMatchResult(state.players, {
      matchId,
      fieldId: selectedFieldId,
      ruleset: selectedRuleset,
      teamAIds: assignment.teamA.map((p) => p.id),
      teamBIds: assignment.teamB.map((p) => p.id),
      scoreA: payload.scoreA,
      scoreB: payload.scoreB,
      winner: payload.winner,
      durationSeconds: payload.durationSeconds,
      roundCounter: state.roundCounter,
      otPairsPlayed: payload.otPairsPlayed,
      winReason: payload.winReason,
      flagRushStats: payload.flagRushStats,
      eventsSummary: payload.eventsSummary,
    });

    const nextRound = state.roundCounter + 1;
    setState((prev) => ({
      players: updatedPlayers,
      matches: [...prev.matches, matchRecord],
      roundCounter: nextRound,
    }));

    // Auto-prepare next balanced match with fair bench rotation!
    const nextTeams = generateBalancedTeams(updatedPlayers, selectedRuleset);
    setAssignment(nextTeams);
    showToast(`Match logged! OpenSkill MMR updated across ${selectedRuleset.shortName}.`);
    if (selectedRuleset.kind !== 'flagrush') {
      setTab('ladder');
    }
  };

  const handleResetDemoData = () => {
    const seed = createInitialSeed();
    setState({
      players: seed.players,
      matches: seed.matches,
      roundCounter: seed.matches.length + 1,
    });
    setAssignment(generateBalancedTeams(seed.players, selectedRuleset));
    showToast('Reset to demo field data.');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand" style={{ cursor: 'pointer' }} onClick={() => setTab('lobby')}>
            <div className="brand-mark">OP</div>
            <span>{BRAND.platformName}</span>
            <span className="brand-sub">Free · MIT</span>
          </div>

          <nav className="nav-tabs" aria-label="Main navigation">
            <button
              className={`nav-tab ${tab === 'lobby' ? 'active' : ''}`}
              onClick={() => setTab('lobby')}
            >
              <Users size={15} /> Ready-Up Lobby
            </button>
            <button
              className={`nav-tab ${tab === 'runner' ? 'active' : ''}`}
              onClick={() => setTab('runner')}
            >
              <Timer size={15} /> Match Runner
            </button>
            <button
              className={`nav-tab ${tab === 'ladder' ? 'active' : ''}`}
              onClick={() => setTab('ladder')}
            >
              <Trophy size={15} /> Ladder &amp; LFG
            </button>
            <button
              className={`nav-tab pitch-tab ${tab === 'pitch' ? 'active' : ''}`}
              onClick={() => setTab('pitch')}
            >
              <Presentation size={15} /> Partner Pitch Deck
            </button>
          </nav>

          <div className="status-pill">
            <span className="status-dot" />
            Offline-First · Local Ledger
          </div>
        </div>
      </header>

      <main className="main-container">
        {tab === 'lobby' && (
          <ReadyUpView
            fields={SEED_FIELDS}
            selectedFieldId={selectedFieldId}
            onSelectField={setSelectedFieldId}
            selectedRuleset={selectedRuleset}
            onSelectRuleset={(id) => {
              setSelectedRulesetId(id);
              showToast(`Switched to ${getRulesetById(id).shortName}`);
            }}
            players={state.players}
            onToggleReady={handleToggleReady}
            onTogglePartyPair={handleTogglePartyPair}
            onToggleVerified={handleToggleVerified}
            onAddPlayer={handleAddPlayer}
            assignment={assignment}
            onGenerateTeams={handleGenerateTeams}
            onLaunchMatch={() => setTab('runner')}
          />
        )}

        {tab === 'runner' && (
          <MatchRunnerView
            ruleset={selectedRuleset}
            assignment={assignment}
            onCommitMatch={handleCommitMatch}
            onBackToLobby={() => setTab('lobby')}
          />
        )}

        {tab === 'ladder' && (
          <LadderView
            players={state.players}
            matches={state.matches}
            fields={SEED_FIELDS}
            activeBucket={selectedRuleset.ratingBucket}
            onResetDemoData={handleResetDemoData}
          />
        )}

        {tab === 'pitch' && (
          <PitchDeckView
            onJumpToLobby={() => setTab('lobby')}
            onJumpToRunner={() => {
              if (!assignment) {
                setAssignment(
                  generateBalancedTeams(state.players, getRulesetById('flagrush-5v5'))
                );
              }
              setSelectedRulesetId('flagrush-5v5');
              setTab('runner');
            }}
          />
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
