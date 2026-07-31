import { useState } from 'react';
import { login, register } from '../services/api';

interface AuthScreenProps {
  onBack: () => void;
  onLogin: (user: { id: number; username: string }) => void;
}

export function AuthScreen({ onBack, onLogin }: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const data = tab === 'login'
        ? await login({ username, password })
        : await register({ username, password });
      onLogin(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen screen-bg">
      <div className="panel auth-panel animate-fade-in">
        <div className="auth-tabs">
          <button
            id="tab-login"
            className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
            onClick={() => { setTab('login'); setError(''); }}
          >
            LOGIN
          </button>
          <button
            id="tab-register"
            className={`auth-tab ${tab === 'register' ? 'active' : ''}`}
            onClick={() => { setTab('register'); setError(''); }}
          >
            REGISTER
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">USERNAME</label>
            <input
              id="input-username"
              type="text"
              className="input-field"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </div>

          <div className="input-group">
            <label className="input-label">PASSWORD</label>
            <input
              id="input-password"
              type="password"
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {error && <div className="auth-error">{error}</div>}

          <div className="menu-buttons">
            <button id="btn-auth-submit" type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'WAIT...' : (tab === 'login' ? 'LOGIN' : 'REGISTER')}
            </button>
            <button id="btn-auth-back" type="button" className="btn btn-ghost" onClick={onBack} disabled={loading}>
              BACK
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
