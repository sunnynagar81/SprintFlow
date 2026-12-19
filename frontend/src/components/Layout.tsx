import { ReactNode, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, Workspace } from '../api';
import { useAuth } from '../auth';
import Avatar from './Avatar';

export default function Layout({ children }: { children?: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  // Reload the list on navigation so a newly created workspace shows up in the sidebar.
  useEffect(() => {
    api<{ workspaces: Workspace[] }>('/workspaces').then((d) => setWorkspaces(d.workspaces)).catch(() => setWorkspaces([]));
  }, [location.pathname]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo-mark small">S</div>
          <span>SprintFlow</span>
        </div>

        <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">⌂</span> Dashboard
        </NavLink>

        <div className="nav-section">Workspaces</div>
        {workspaces.map((w) => (
          <NavLink key={w.id} to={`/workspaces/${w.id}`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="ws-dot">{w.name.charAt(0).toUpperCase()}</span>
            <span className="truncate">{w.name}</span>
          </NavLink>
        ))}
        {workspaces.length === 0 && <div className="nav-empty">No workspaces yet</div>}

        <div className="sidebar-foot">
          <div className="me">
            {user && <Avatar name={user.name} size={32} />}
            <div className="me-text">
              <strong className="truncate">{user?.name}</strong>
              <span className="muted truncate small">{user?.email}</span>
            </div>
          </div>
          <button
            className="btn ghost full"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="content">{children ?? <Outlet />}</div>
    </div>
  );
}