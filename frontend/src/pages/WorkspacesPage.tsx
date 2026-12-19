import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, Workspace } from '../api';
import { useAuth } from '../auth';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { roleLabel } from '../components/labels';

export default function WorkspacesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ workspaces: Workspace[] }>('/workspaces')
      .then((d) => setWorkspaces(d.workspaces))
      .catch(() => toast.show('Could not load workspaces', 'error'));
  }, [toast]);

  const firstName = user?.name.split(' ')[0] ?? '';

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await api<{ workspace: Workspace }>('/workspaces', { method: 'POST', body: JSON.stringify({ name }) });
      toast.show(`Workspace "${d.workspace.name}" created`, 'success');
      navigate(`/workspaces/${d.workspace.id}`);
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Could not create workspace', 'error');
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Hi {firstName} 👋</h1>
          <p className="muted">Pick a workspace to see its projects and team.</p>
        </div>
        <button className="btn primary" onClick={() => setCreating(true)}>+ New workspace</button>
      </header>

      {workspaces === null && (
        <div className="grid">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton card-skel" />)}
        </div>
      )}

      {workspaces?.length === 0 && (
        <div className="empty">
          <div className="empty-icon">🏢</div>
          <h3>No workspaces yet</h3>
          <p className="muted">Create a workspace for your company or team to get started.</p>
          <button className="btn primary" onClick={() => setCreating(true)}>Create your first workspace</button>
        </div>
      )}

      {workspaces && workspaces.length > 0 && (
        <div className="grid">
          {workspaces.map((w, i) => (
            <Link key={w.id} to={`/workspaces/${w.id}`} className="ws-card">
              <div className={`ws-card-banner hue-${i % 4}`}>{w.name.charAt(0).toUpperCase()}</div>
              <div className="ws-card-body">
                <strong>{w.name}</strong>
                <span className={`role-pill role-${w.role.toLowerCase()}`}>{roleLabel(w.role)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="Create a workspace" onClose={() => setCreating(false)}>
          <form id="create-ws" className="form" onSubmit={create}>
            <label className="field">
              <span>Workspace name</span>
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} placeholder="e.g. Acme Corp" />
            </label>
            <p className="muted small">You will be the Admin of this workspace and can invite your team.</p>
          </form>
          <div className="modal-actions">
            <button className="btn" onClick={() => setCreating(false)}>Cancel</button>
            <button form="create-ws" className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}</button>
          </div>
        </Modal>
      )}
    </main>
  );
}
