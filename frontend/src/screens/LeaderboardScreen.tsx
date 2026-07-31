import { useEffect, useState } from 'react';
import { getLeaderboard } from '../services/api';
import type { LeaderboardEntry } from '../services/api';

interface LeaderboardScreenProps {
  onBack: () => void;
}

export function LeaderboardScreen({ onBack }: LeaderboardScreenProps) {
  const [scores, setScores] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLeaderboard()
      .then(data => setScores(data))
      .catch(err => console.error('Leaderboard fetch failed:', err))
      .finally(() => setLoading(false));
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="screen screen-bg">
      <div className="panel animate-fade-in" style={{ width: '90%', maxWidth: '900px', maxHeight: '85vh', overflowY: 'auto' }}>
        <h1 className="heading-display" style={{ marginBottom: '1.5rem' }}>LEADERBOARD</h1>

        {loading ? (
          <div className="text-dim text-mono">LOADING...</div>
        ) : scores.length === 0 ? (
          <div className="text-dim text-mono">No scores yet. Be the first!</div>
        ) : (
          <table className="data-table" style={{ width: '100%', textAlign: 'left' }}>
            <thead>
              <tr>
                <th>RANK</th>
                <th>PLAYER</th>
                <th>SCORE</th>
                <th>ZONE</th>
                <th>KILLS</th>
                <th>TIME</th>
                <th>DATE</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((entry, i) => (
                <tr key={entry.id} style={{
                  color: i === 0 ? '#ffd700' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : 'inherit'
                }}>
                  <td>{i + 1}</td>
                  <td>{entry.username}</td>
                  <td>{entry.score.toLocaleString()}</td>
                  <td>{entry.level}</td>
                  <td>{entry.enemies_killed}</td>
                  <td>{formatTime(entry.time_played)}</td>
                  <td>{new Date(entry.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="menu-buttons" style={{ marginTop: '1.5rem' }}>
          <button id="btn-leaderboard-back" className="btn btn-ghost" onClick={onBack}>BACK</button>
        </div>
      </div>
    </div>
  );
}
