import { Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import WorkspacesPage from './pages/WorkspacesPage';
import WorkspacePage from './pages/WorkspacePage';
import BoardPage from './pages/BoardPage';

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center muted">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <header className="topbar">
      <Link to="/" className="brand">SprintFlow</Link>
      <div className="topbar-right">
        <span className="muted">{user.name}</span>
        <button className="btn ghost" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/" element={<Protected><WorkspacesPage /></Protected>} />
        <Route path="/workspaces/:workspaceId" element={<Protected><WorkspacePage /></Protected>} />
        <Route path="/projects/:projectId" element={<Protected><BoardPage /></Protected>} />
        <Route path="*" element={<div className="center"><h2>Page not found</h2><Link to="/">Go home</Link></div>} />
      </Routes>
    </>
  );
}
