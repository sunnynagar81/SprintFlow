import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { getSocket } from '../lib/socket';
import Avatar from './Avatar';

export interface ActivityEntry {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  actor: { id: string; name: string };
}

const ICON: Record<string, string> = {
  TASK_CREATED: '＋',
  TASK_UPDATED: '✎',
  TASK_MOVED: '⇄',
  TASK_DELETED: '✕',
  PROJECT_CREATED: '★',
  PROJECT_DELETED: '✕',
};

function timeAgo(iso: string) {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ActivityFeed({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<ActivityEntry[] | null>(null);
  const [error, setError] = useState('');

  // Initial history, newest first.
  useEffect(() => {
    let cancelled = false;
    api<{ activity: ActivityEntry[] }>(`/projects/${projectId}/activity`)
      .then((d) => { if (!cancelled) setItems(d.activity); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load activity'); });
    return () => { cancelled = true; };
  }, [projectId]);

  // New entries arrive over the same socket the board uses (the board joins the project room).
  useEffect(() => {
    const socket = getSocket();
    const onNew = ({ entry }: { entry: ActivityEntry }) => {
      setItems((prev) => (prev && !prev.some((e) => e.id === entry.id) ? [entry, ...prev].slice(0, 50) : prev));
    };
    socket.on('activity:new', onNew);
    return () => { socket.off('activity:new', onNew); };
  }, []);

  return (
    <section className="panel activity" aria-label="Activity">
      <div className="activity-head">
        <h2>Activity</h2>
        <span className="muted small">Audit trail</span>
      </div>

      {error && <div className="alert error">{error}</div>}
      {!error && items === null && <div className="skeleton activity-skel" />}
      {items?.length === 0 && <p className="muted small">No activity yet. Create a task to get started.</p>}

      {items && items.length > 0 && (
        <ul className="activity-list">
          {items.map((e) => (
            <li key={e.id} className="activity-item">
              <Avatar name={e.actor.name} size={28} />
              <div className="act-body">
                <div className="act-text">
                  <span className="act-icon" aria-hidden="true">{ICON[e.action] ?? '•'}</span>{' '}
                  <strong>{e.actor.name}</strong> {e.summary}
                </div>
                <div className="act-time">{timeAgo(e.createdAt)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}