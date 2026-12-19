import { ReactNode } from 'react';

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <div className="logo-mark">S</div>
        <h2>Plan sprints.<br />Ship on time.</h2>
        <p>One board for every team. Each company's data stays private, and every member gets exactly the access they need.</p>
        <ul className="hero-points">
          <li>Kanban boards with drag-and-drop</li>
          <li>Role-based access for admins, managers and developers</li>
          <li>Separate, isolated workspace for each company</li>
        </ul>
      </aside>
      <main className="auth-form-side">
        <div className="auth-form-wrap">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
