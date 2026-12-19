import { ReactNode } from 'react';
import { Navigate, Route, Routes, Link } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import WorkspacesPage from './pages/WorkspacesPage';
import WorkspacePage from './pages/WorkspacePage';
import BoardPage from './pages/BoardPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

// "/" shows the landing page to visitors and the dashboard to logged-in users.
function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot"><div className="spinner" /></div>;
  if (!user) return <LandingPage />;
  return (
    <Layout>
      <WorkspacesPage />
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/workspaces/:workspaceId" element={<WorkspacePage />} />
        <Route path="/projects/:projectId" element={<BoardPage />} />
      </Route>
      <Route
        path="*"
        element={
          <div className="boot">
            <div>
              <h2>Page not found</h2>
              <Link to="/">Go to home</Link>
            </div>
          </div>
        }
      />
    </Routes>
  );
}