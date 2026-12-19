import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, Project, Role, WorkspaceDetail } from '../api';

export default function WorkspacePage() {
  const { workspaceId } = useParams();
  const [ws, setWs] = useState<WorkspaceDetail | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [projectName, setProjectName] = useState('');
  const [invite, setInvite] = useState({ email: '', role: 'DEVELOPER' as Role });
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [w, p] = await Promise.all([
        api<{ workspace: WorkspaceDetail }>(`/workspaces/${workspaceId}`),
        api<{ projects: Project[] }>(`/workspaces/${workspaceId}/projects`),
      ]);
      setWs(w.workspace);
      setProjects(p.projects);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load workspace');
    }
  }, [workspaceId]);

  useEffect(() => { load(); }, [load]);

  const canManageProjects = ws?.myRole === 'ADMIN' || ws?.myRole === 'PROJECT_MANAGER';
  const isAdmin = ws?.myRole === 'ADMIN';

  const createProject = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/workspaces/${workspaceId}/projects`, { method: 'POST', body: JSON.stringify({ name: projectName }) });
      setProjectName('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create project');
    }
  };

  const inviteMember = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api(`/workspaces/${workspaceId}/members`, { method: 'POST', body: JSON.stringify(invite) });
      setNotice(`Added ${invite.email} as ${invite.role.replace('_', ' ').toLowerCase()}`);
      setInvite({ email: '', role: 'DEVELOPER' });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add member');
    }
  };

  const deleteProject = async (id: string) => {
    if (!confirm('Delete this project and all its tasks?')) return;
    try {
      await api(`/projects/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete project');
    }
  };

  if (error && !ws) return <main className="page"><div className="error">{error}</div></main>;
  if (!ws) return <main className="page muted">Loading…</main>;

  return (
    <main className="page">
      <h1>{ws.name}</h1>
      <p className="muted">Your role: <span className="badge">{ws.myRole.replace('_', ' ')}</span></p>
      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}

      <section>
        <h2>Projects</h2>
        {projects.length === 0 && <p className="muted">No projects yet.</p>}
        <div className="grid">
          {projects.map((p) => (
            <div key={p.id} className="card project-card">
              <Link to={`/projects/${p.id}`}><strong>{p.name}</strong></Link>
              {isAdmin && <button className="btn small danger" onClick={() => deleteProject(p.id)}>Delete</button>}
            </div>
          ))}
        </div>
        {canManageProjects && (
          <form className="card inline-form" onSubmit={createProject}>
            <h3>New project</h3>
            <div className="row">
              <input placeholder="Project name" value={projectName} onChange={(e) => setProjectName(e.target.value)} required minLength={2} />
              <button className="btn primary">Create</button>
            </div>
          </form>
        )}
      </section>

      <section>
        <h2>Members</h2>
        <ul className="list">
          {ws.members.map((m) => (
            <li key={m.id}>
              <span>{m.name} <span className="muted">{m.email}</span></span>
              <span className="badge">{m.role.replace('_', ' ')}</span>
            </li>
          ))}
        </ul>
        {isAdmin && (
          <form className="card inline-form" onSubmit={inviteMember}>
            <h3>Invite a member</h3>
            <p className="muted">They need to have a SprintFlow account first.</p>
            <div className="row">
              <input type="email" placeholder="Email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required />
              <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as Role })}>
                <option value="DEVELOPER">Developer</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="ADMIN">Admin</option>
              </select>
              <button className="btn primary">Invite</button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
