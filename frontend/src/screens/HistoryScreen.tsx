import { useEffect, useState } from 'react';
import { getHistory, getUserReplays } from '../services/api';
import type { LeaderboardEntry } from '../services/api';

interface HistoryScreenProps {
  user: { id: number; username: string } | null;
  onBack: () => void;
  onWatchReplay: (replayId: number) => void;
}

export function HistoryScreen({ user, onBack, onWatchReplay }: HistoryScreenProps) {
  const [history, setHistory] = useState<LeaderboardEntry[]>([]);
  const [replays, setReplays] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    Promise.all([
      getHistory().catch(() => []),
      getUserReplays().catch(() => []),
    ]).then(([historyData, replaysData]) => {
      setHistory(historyData);
      setReplays(replaysData);
      setLoading(false);
    });
  }, [user]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="screen screen-bg">
      <div className="panel animate-fade-in" style={{ width: '90%', maxWidth: '900px', maxHeight: '85vh', overflowY: 'auto' }}>
        <h1 className="heading-display" style={{ marginBottom: '1.5rem' }}>YOUR HISTORY</h1>

        {!user ? (
          <div className="text-dim text-mono">Please login to view history.</div>
        ) : loading ? (
          <div className="text-dim text-mono">LOADING...</div>
        ) : (
          <>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem', color: 'var(--color-primary)' }}>SCORES</h2>
            {history.length === 0 ? (
              <p className="text-dim">No scores yet.</p>
            ) : (
              <table className="data-table" style={{ width: '100%', textAlign: 'left', marginBottom: '2rem' }}>
                <thead>
                  <tr>
                    <th>SCORE</th>
                    <th>ZONE</th>
                    <th>KILLS</th>
                    <th>TIME</th>
                    <th>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h, i) => (
                    <tr key={h.id || i}>
                      <td>{h.score.toLocaleString()}</td>
                      <td>{h.level}</td>
                      <td>{h.enemies_killed}</td>
                      <td>{formatTime(h.time_played)}</td>
                      <td>{new Date(h.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem', color: 'var(--color-primary)' }}>REPLAYS</h2>
            {replays.length === 0 ? (
              <p className="text-dim">No replays saved.</p>
            ) : (
              <table className="data-table" style={{ width: '100%', textAlign: 'left' }}>
                <thead>
                  <tr>
                    <th>SEED</th>
                    <th>SCORE</th>
                    <th>ZONE</th>
                    <th>DATE</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {replays.map((r, i) => (
                    <tr key={(r.id as number) || i}>
                      <td>{r.seed as string}</td>
                      <td>{(r.final_score as number)?.toLocaleString()}</td>
                      <td>{r.final_level as number}</td>
                      <td>{new Date(r.created_at as string).toLocaleDateString()}</td>
                      <td>
                        <button className="btn btn-sm" onClick={() => onWatchReplay(r.id as number)}>WATCH</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        <div className="menu-buttons" style={{ marginTop: '1.5rem' }}>
          <button id="btn-history-back" className="btn btn-ghost" onClick={onBack}>BACK</button>
        </div>
      </div>
    </div>
  );
}
