import { DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, Project, Role, Task, TaskStatus, WorkspaceDetail } from '../api';
import { useAuth } from '../auth';
import Avatar from '../components/Avatar';
import ActivityFeed from '../components/ActivityFeed';
import TaskModal from '../components/TaskModal';
import { useToast } from '../components/Toast';
import { getSocket } from '../lib/socket';

const COLUMNS: { status: TaskStatus; label: string; color: string }[] = [
  { status: 'TODO', label: 'To Do', color: '#94a3b8' },
  { status: 'IN_PROGRESS', label: 'In Progress', color: '#6366f1' },
  { status: 'DONE', label: 'Done', color: '#10b981' },
];

export default function BoardPage() {
  const { projectId = '' } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [ws, setWs] = useState<WorkspaceDetail | null>(null);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [creatingIn, setCreatingIn] = useState<TaskStatus | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);
  const [live, setLive] = useState(false);

  // Keep the latest toast function in a ref so the socket effect doesn't re-run on every render.
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const load = useCallback(async () => {
    try {
      const p = await api<{ project: Project }>(`/projects/${projectId}`);
      const [w, t] = await Promise.all([
        api<{ workspace: WorkspaceDetail }>(`/workspaces/${p.project.workspaceId}`),
        api<{ tasks: Task[] }>(`/projects/${projectId}/tasks`),
      ]);
      setProject(p.project);
      setWs(w.workspace);
      setTasks(t.tasks);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load this board');
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  // Real-time: join this project's room and apply changes made by teammates.
  const userId = user?.id;
  useEffect(() => {
    if (!projectId) return;
    const socket = getSocket();

    const join = () => {
      setLive(true);
      socket.emit('project:join', projectId, (res: { ok: boolean; error?: string }) => {
        if (!res.ok) toastRef.current.show(res.error ?? 'Live updates unavailable', 'error');
      });
    };
    const onDisconnect = () => setLive(false);
    const onCreated = ({ task, actorId }: { task: Task; actorId: string }) => {
      if (actorId !== userId) toastRef.current.show(`New task: ${task.title}`);
      setTasks((prev) => (prev && !prev.some((t) => t.id === task.id) ? [...prev, task] : prev));
    };
    const onUpdated = ({ task }: { task: Task }) => {
      setTasks((prev) => prev?.map((t) => (t.id === task.id ? task : t)) ?? null);
    };
    const onDeleted = ({ id, actorId }: { id: string; actorId: string }) => {
      if (actorId !== userId) toastRef.current.show('A task was deleted');
      setTasks((prev) => prev?.filter((t) => t.id !== id) ?? null);
    };
    const onProjectDeleted = () => {
      toastRef.current.show('This project was deleted', 'error');
      navigate('/');
    };

    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on('task:created', onCreated);
    socket.on('task:updated', onUpdated);
    socket.on('task:deleted', onDeleted);
    socket.on('project:deleted', onProjectDeleted);

    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.emit('project:leave', projectId);
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('task:created', onCreated);
      socket.off('task:updated', onUpdated);
      socket.off('task:deleted', onDeleted);
      socket.off('project:deleted', onProjectDeleted);
      socket.disconnect();
      setLive(false);
    };
  }, [projectId, userId, navigate]);

  const grouped = useMemo(() => {
    const g: Record<TaskStatus, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
    (tasks ?? []).forEach((t) => g[t.status].push(t));
    return g;
  }, [tasks]);

  const myRole: Role | undefined = ws?.myRole;
  const canDelete = (t: Task) => t.creatorId === user?.id || myRole === 'ADMIN' || myRole === 'PROJECT_MANAGER';

  // Optimistic move: update the UI first, save in the background, and roll back on failure.
  const moveTask = async (taskId: string, status: TaskStatus) => {
    const current = tasks?.find((t) => t.id === taskId);
    if (!current || current.status === status) return;
    setTasks((prev) => prev?.map((t) => (t.id === taskId ? { ...t, status } : t)) ?? null);
    try {
      await api(`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Could not move task', 'error');
      setTasks((prev) => prev?.map((t) => (t.id === taskId ? { ...t, status: current.status } : t)) ?? null);
    }
  };

  const onDrop = (e: DragEvent, status: TaskStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setOverColumn(null);
    setDraggingId(null);
    if (id) moveTask(id, status);
  };

  const shiftStatus = (task: Task, dir: -1 | 1) => {
    const idx = COLUMNS.findIndex((c) => c.status === task.status);
    const next = COLUMNS[idx + dir];
    if (next) moveTask(task.id, next.status);
  };

  if (loadError) return <main className="page"><div className="alert error">{loadError}</div></main>;
  if (!project || !tasks || !ws) {
    return (
      <main className="page">
        <div className="skeleton title-skel" />
        <div className="board">{[0, 1, 2].map((i) => <div key={i} className="skeleton column-skel" />)}</div>
      </main>
    );
  }

  return (
    <main className="page board-page">
      <header className="page-head">
        <div>
          <nav className="crumbs">
            <Link to="/">Dashboard</Link> <span>/</span> <Link to={`/workspaces/${ws.id}`}>{ws.name}</Link> <span>/</span> <span>{project.name}</span>
          </nav>
          <h1>{project.name}</h1>
        </div>
        <div className="board-stats">
          <span className={`live-pill ${live ? 'on' : ''}`} title={live ? 'Changes appear instantly' : 'Reconnecting…'}>
            <i /> {live ? 'Live' : 'Connecting…'}
          </span>
          <span><strong>{tasks.length}</strong> tasks</span>
          <span><strong>{grouped.DONE.length}</strong> done</span>
        </div>
      </header>

      <div className="board">
        {COLUMNS.map((col) => (
          <section
            key={col.status}
            className={`column ${overColumn === col.status ? 'drop-target' : ''}`}
            style={{ ['--accent' as string]: col.color }}
            onDragOver={(e) => { e.preventDefault(); setOverColumn(col.status); }}
            onDragLeave={() => setOverColumn(null)}
            onDrop={(e) => onDrop(e, col.status)}
          >
            <header className="column-head">
              <div className="column-title">
                <span className="column-dot" />
                <h3>{col.label}</h3>
                <span className="count-pill">{grouped[col.status].length}</span>
              </div>
              <button className="icon-btn" title={`Add task to ${col.label}`} onClick={() => setCreatingIn(col.status)} aria-label={`Add task to ${col.label}`}>+</button>
            </header>

            <div className="column-body">
              {grouped[col.status].length === 0 && <div className="column-empty">Drop tasks here</div>}
              {grouped[col.status].map((t) => {
                const idx = COLUMNS.findIndex((c) => c.status === t.status);
                return (
                  <article
                    key={t.id}
                    className={`task ${draggingId === t.id ? 'dragging' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      setDraggingId(t.id);
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => setDraggingId(null)}
                    onClick={() => setEditing(t)}
                  >
                    <div className="task-title">{t.title}</div>
                    {t.description && <div className="task-desc">{t.description}</div>}
                    <div className="task-foot">
                      {t.assignee ? (
                        <span className="assignee"><Avatar name={t.assignee.name} size={22} /> {t.assignee.name}</span>
                      ) : (
                        <span className="muted small">Unassigned</span>
                      )}
                      <div className="task-move" onClick={(e) => e.stopPropagation()}>
                        {idx > 0 && <button className="icon-btn small" title="Move left" onClick={() => shiftStatus(t, -1)}>←</button>}
                        {idx < COLUMNS.length - 1 && <button className="icon-btn small" title="Move right" onClick={() => shiftStatus(t, 1)}>→</button>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

        <ActivityFeed projectId={projectId} />

      {creatingIn && (
        <TaskModal
          project={project}
          members={ws.members}
          defaultStatus={creatingIn}
          canDelete={false}
          onClose={() => setCreatingIn(null)}
          onSaved={() => { setCreatingIn(null); load(); }}
        />
      )}

      {editing && (
        <TaskModal
          task={editing}
          project={project}
          members={ws.members}
          canDelete={canDelete(editing)}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </main>
  );
}