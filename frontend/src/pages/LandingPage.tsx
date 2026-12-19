import { Link } from 'react-router-dom';

const FEATURES = [
  { icon: '🏢', title: 'Multi-company workspaces', text: 'Each company gets its own workspace. Projects, tasks and members from one company are never visible to another.' },
  { icon: '🔐', title: 'Role-based access', text: 'Admins manage the team, Project Managers create projects, and Developers focus on tasks. Permissions are checked on the server, not just hidden in the UI.' },
  { icon: '🗂️', title: 'Kanban boards', text: 'Organize work into To Do, In Progress and Done. Drag tasks between columns, or use the arrow buttons.' },
  { icon: '👥', title: 'Assign and track', text: 'Assign tasks to teammates and see who is working on what, at a glance.' },
  { icon: '🔑', title: 'Secure by default', text: 'JWT sessions and bcrypt-hashed passwords. Login errors never reveal whether an email is registered.' },
  { icon: '⚡', title: 'Live and fast (roadmap)', text: 'Redis caching and real-time updates with Socket.io are planned next, so every board stays in sync for the whole team.' },
];

const STEPS = [
  { n: '1', title: 'Create a workspace', text: 'Sign up and create a workspace for your company or team. You become its Admin.' },
  { n: '2', title: 'Invite your team', text: 'Add teammates by email and choose the role each one needs.' },
  { n: '3', title: 'Plan and ship', text: 'Create projects, add tasks, and move them across the board as the work moves forward.' },
];

const ROLES = [
  { role: 'Admin', can: 'Invite members, create and delete projects, and manage all tasks.' },
  { role: 'Project Manager', can: 'Create projects, manage tasks, and delete any task.' },
  { role: 'Developer', can: 'View projects, create and move tasks, and delete tasks they created.' },
];

const STACK = ['React', 'TypeScript', 'Vite', 'Node.js', 'Express', 'PostgreSQL', 'Prisma', 'JWT', 'bcrypt'];

function MockBoard() {
  const columns = [
    { title: 'To Do', color: '#94a3b8', items: ['Design login screen', 'Write API docs'] },
    { title: 'In Progress', color: '#6366f1', items: ['Set up CI pipeline'] },
    { title: 'Done', color: '#10b981', items: ['Create database schema'] },
  ];
  return (
    <div className="mock">
      <div className="mock-bar"><span /><span /><span /></div>
      <div className="mock-cols">
        {columns.map((col) => (
          <div key={col.title} className="mock-col" style={{ ['--accent' as string]: col.color }}>
            <div className="mock-head">{col.title}</div>
            {col.items.map((item) => <div key={item} className="mock-card">{item}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="landing-brand">
          <div className="logo-mark small">S</div>
          <span>SprintFlow</span>
        </Link>
        <nav className="landing-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#roles">Roles</a>
          <a href="#stack">Tech stack</a>
        </nav>
        <div className="landing-actions">
          <Link to="/login" className="btn">Log in</Link>
          <Link to="/signup" className="btn primary">Get started</Link>
        </div>
      </header>

      <section className="landing-hero">
        <div>
          <span className="pill-tag">Multi-tenant · Role-based · Kanban</span>
          <h1>Run every sprint on one <span className="grad-text">clear board</span>.</h1>
          <p className="lead">
            SprintFlow is a project management tool for software teams. Each company works in its own isolated workspace,
            roles control who can do what, and a Kanban board keeps everyone on the same page.
          </p>
          <div className="hero-cta">
            <Link to="/signup" className="btn primary lg">Start for free</Link>
            <Link to="/login" className="btn lg">I already have an account</Link>
          </div>
          <p className="muted small">Set up your first workspace in under a minute.</p>
        </div>
        <div aria-hidden="true"><MockBoard /></div>
      </section>

      <section className="landing-section" id="features">
        <div className="section-title">
          <p className="eyebrow">Features</p>
          <h2>Everything a team needs, nothing it doesn't</h2>
          <p>Focused on the parts that matter most for planning and shipping work together.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <div className="feature-icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" id="how">
        <div className="section-title">
          <p className="eyebrow">How it works</p>
          <h2>From sign-up to shipping in three steps</h2>
        </div>
        <div className="steps">
          {STEPS.map((s) => (
            <div key={s.n} className="step">
              <div className="step-n">{s.n}</div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" id="roles">
        <div className="section-title">
          <p className="eyebrow">Roles</p>
          <h2>The right access for everyone</h2>
          <p>Permissions are enforced by the API, so people only do what their role allows.</p>
        </div>
        <div className="roles-table">
          {ROLES.map((r) => (
            <div key={r.role} className="role-row">
              <strong>{r.role}</strong>
              <p>{r.can}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" id="stack">
        <div className="section-title">
          <p className="eyebrow">Built with</p>
          <h2>A modern full-stack setup</h2>
          <p>Frontend and backend are written in TypeScript, with a relational database and a typed ORM.</p>
        </div>
        <div className="chips">
          {STACK.map((s) => <span key={s} className="chip">{s}</span>)}
        </div>
      </section>

      <section className="cta-band">
        <h2>Ready to bring your team onto one board?</h2>
        <p>Create a workspace, invite your people, and start planning in minutes.</p>
        <Link to="/signup" className="btn primary lg">Create your workspace</Link>
      </section>

      <footer className="landing-footer">
        SprintFlow · Built with React, Node.js and PostgreSQL · {new Date().getFullYear()}
      </footer>
    </div>
  );
}