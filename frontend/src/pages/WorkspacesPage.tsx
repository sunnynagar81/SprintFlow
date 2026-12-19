import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, Workspace } from '../api';

export default function WorkspacesPage() {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ workspaces: Workspace[] }>('/workspaces').then((d) => setWorkspaces(d.workspaces)).catch(() => setError('Could not load workspaces'));
  }, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const d = await api<{ workspace: Workspace }>('/workspaces', { method: 'POST', body: JSON.stringify({ name }) });
      navigate(`/workspaces/${d.workspace.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create workspace');
    }
  };

  return (
    <main className="page">
      <h1>Your workspaces</h1>
      <p className="muted">A workspace is a company or team. Data in one workspace is never visible to another.</p>

      {error && <div className="error">{error}</div>}
      {workspaces === null && !error && <p className="muted">Loading…</p>}
      {workspaces?.length === 0 && <p className="muted">You're not in any workspace yet. Create one below.</p>}

      <div className="grid">
        {workspaces?.map((w) => (
          <Link key={w.id} to={`/workspaces/${w.id}`} className="card workspace-card">
            <strong>{w.name}</strong>
            <span className="badge">{w.role.replace('_', ' ')}</span>
          </Link>
        ))}
      </div>

      <form className="card inline-form" onSubmit={create}>
        <h3>Create a workspace</h3>
        <div className="row">
          <input placeholder="Company or team name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          <button className="btn primary">Create</button>
        </div>
      </form>
    </main>
  );
}
