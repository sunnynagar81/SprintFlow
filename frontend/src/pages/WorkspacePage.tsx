import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, Project, Role, WorkspaceDetail } from '../api';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { roleLabel } from '../components/labels';

export default function WorkspacePage() {
  const { workspaceId = '' } = useParams();
  const toast = useToast();
  const [ws, setWs] = useState<WorkspaceDetail | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState<'project' | 'invite' | null>(null);
  const [projectName, setProjectName] = useState('');
  const [invite, setInvite] = useState<{ email: string; role: Role }>({ email: '', role: 'DEVELOPER' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [w, p] = await Promise.all([
        api<{ workspace: WorkspaceDetail }>(`/workspaces/${workspaceId}`),
        api<{ projects: Project[] }>(`/workspaces/${workspaceId}/projects`),
      ]);
      setWs(w.workspace);
      setProjects(p.projects);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load workspace');
    }
  }, [workspaceId]);

  useEffect(() => { load(); }, [load]);

  const canCreateProjects = ws?.myRole === 'ADMIN' || ws?.myRole === 'PROJECT_MANAGER';
  const isAdmin = ws?.myRole === 'ADMIN';

  const run = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await fn();
      toast.show(success, 'success');
      setModal(null);
      await load();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Something went wrong', 'error');
    } finally {
      setBusy(false);
    }
  };

  const createProject = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api(`/workspaces/${workspaceId}/projects`, { method: 'POST', body: JSON.stringify({ name: projectName }) });
      setProjectName('');
    }, 'Project created');
  };

  const inviteMember = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api(`/workspaces/${workspaceId}/members`, { method: 'POST', body: JSON.stringify(invite) });
      setInvite({ email: '', role: 'DEVELOPER' });
    }, 'Member added');
  };

  const deleteProject = async (p: Project) => {
    if (!confirm(`Delete "${p.name}" and all its tasks? This cannot be undone.`)) return;
    try {
      await api(`/projects/${p.id}`, { method: 'DELETE' });
      toast.show('Project deleted', 'success');
      load();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Could not delete project', 'error');
    }
  };

  if (loadError) return <main className="page"><div className="alert error">{loadError}</div></main>;
  if (!ws || !projects) {
    return (
      <main className="page">
        <div className="skeleton title-skel" />
        <div className="grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton card-skel" />)}</div>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>{ws.name}</h1>
          <span className={`role-pill role-${ws.myRole.toLowerCase()}`}>You are {roleLabel(ws.myRole)}</span>
        </div>
        {canCreateProjects && <button className="btn primary" onClick={() => setModal('project')}>+ New project</button>}
      </header>

      <section className="section">
        <div className="section-head">
          <h2>Projects <span className="count-pill">{projects.length}</span></h2>
        </div>
        {projects.length === 0 ? (
          <div className="empty compact">
            <div className="empty-icon">📋</div>
            <h3>No projects yet</h3>
            <p className="muted">{canCreateProjects ? 'Create a project to start adding tasks to a board.' : 'Ask an Admin or Project Manager to create one.'}</p>
          </div>
        ) : (
          <div className="grid">
            {projects.map((p, i) => (
              <div key={p.id} className="project-card">
                <Link to={`/projects/${p.id}`} className="project-link">
                  <div className={`project-icon hue-${i % 4}`}>{p.name.charAt(0).toUpperCase()}</div>
                  <strong>{p.name}</strong>
                  <span className="muted small">Open board →</span>
                </Link>
                {isAdmin && (
                  <button className="icon-btn danger" title="Delete project" onClick={() => deleteProject(p)} aria-label="Delete project">🗑</button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Team <span className="count-pill">{ws.members.length}</span></h2>
          {isAdmin && <button className="btn" onClick={() => setModal('invite')}>+ Invite member</button>}
        </div>
        <div className="panel">
          {ws.members.map((m) => (
            <div key={m.id} className="member-row">
              <Avatar name={m.name} size={36} />
              <div className="member-info">
                <strong>{m.name}</strong>
                <span className="muted small">{m.email}</span>
              </div>
              <span className={`role-pill role-${m.role.toLowerCase()}`}>{roleLabel(m.role)}</span>
            </div>
          ))}
        </div>
      </section>

      {modal === 'project' && (
        <Modal title="New project" onClose={() => setModal(null)}>
          <form id="new-project" className="form" onSubmit={createProject}>
            <label className="field">
              <span>Project name</span>
              <input autoFocus required minLength={2} maxLength={80} value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="e.g. Website redesign" />
            </label>
          </form>
          <div className="modal-actions">
            <button className="btn" onClick={() => setModal(null)}>Cancel</button>
            <button form="new-project" className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button>
          </div>
        </Modal>
      )}

      {modal === 'invite' && (
        <Modal title="Invite a teammate" onClose={() => setModal(null)}>
          <form id="invite" className="form" onSubmit={inviteMember}>
            <label className="field">
              <span>Email</span>
              <input type="email" autoFocus required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} placeholder="teammate@company.com" />
              <em className="hint">They need a SprintFlow account first.</em>
            </label>
            <label className="field">
              <span>Role</span>
              <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as Role })}>
                <option value="DEVELOPER">Developer: works on tasks</option>
                <option value="PROJECT_MANAGER">Project Manager: creates projects</option>
                <option value="ADMIN">Admin: full control</option>
              </select>
            </label>
          </form>
          <div className="modal-actions">
            <button className="btn" onClick={() => setModal(null)}>Cancel</button>
            <button form="invite" className="btn primary" disabled={busy}>{busy ? 'Adding…' : 'Send invite'}</button>
          </div>
        </Modal>
      )}
    </main>
  );
}
