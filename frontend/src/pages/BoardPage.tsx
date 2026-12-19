import { DragEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, Task, TaskStatus } from '../api';
import { useAuth } from '../auth';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'DONE', label: 'Done' },
];

export default function BoardPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectName, setProjectName] = useState('');
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ tasks: Task[] }>(`/projects/${projectId}/tasks`);
      setTasks(d.tasks);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load board');
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  // Project name comes from the workspace listing; fetch it via the first task response is not enough, so read the project endpoint.
  useEffect(() => {
    api<{ project: { name: string } }>(`/projects/${projectId}`)
      .then((d) => setProjectName(d.project.name))
      .catch(() => setProjectName('Project'));
  }, [projectId]);

  const grouped = useMemo(() => {
    const g: Record<TaskStatus, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
    tasks.forEach((t) => g[t.status].push(t));
    return g;
  }, [tasks]);

  // Optimistic move: update the UI first, then save. Reload on failure to recover.
  const moveTask = async (taskId: string, status: TaskStatus) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === status) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    try {
      await api(`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not move task');
      load();
    }
  };

  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/projects/${projectId}/tasks`, { method: 'POST', body: JSON.stringify({ title }) });
      setTitle('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add task');
    }
  };

  const removeTask = async (taskId: string) => {
    try {
      await api(`/tasks/${taskId}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete task');
    }
  };

  const onDragStart = (e: DragEvent, id: string) => {
    setDragging(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = (e: DragEvent, status: TaskStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragging;
    setOverColumn(null);
    setDragging(null);
    if (id) moveTask(id, status);
  };

  return (
    <main className="page">
      <div className="crumbs"><Link to="/">Workspaces</Link> / {projectName || '…'}</div>
      <h1>{projectName}</h1>
      {error && <div className="error">{error}</div>}

      <div className="board">
        {COLUMNS.map((col) => (
          <section
            key={col.status}
            className={`column ${overColumn === col.status ? 'drop-target' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOverColumn(col.status); }}
            onDragLeave={() => setOverColumn(null)}
            onDrop={(e) => onDrop(e, col.status)}
          >
            <header>
              <h3>{col.label}</h3>
              <span className="count">{grouped[col.status].length}</span>
            </header>
            {grouped[col.status].map((t) => (
              <article
                key={t.id}
                className={`task ${dragging === t.id ? 'dragging' : ''}`}
                draggable
                onDragStart={(e) => onDragStart(e, t.id)}
                onDragEnd={() => setDragging(null)}
              >
                <div className="task-title">{t.title}</div>
                {t.description && <div className="muted small">{t.description}</div>}
                <div className="task-foot">
                  <span className="muted small">{t.assignee ? t.assignee.name : 'Unassigned'}</span>
                  <div className="task-actions">
                    {col.status !== 'TODO' && (
                      <button className="icon" title="Move left" onClick={() => moveTask(t.id, COLUMNS[COLUMNS.findIndex((c) => c.status === col.status) - 1].status)}>←</button>
                    )}
                    {col.status !== 'DONE' && (
                      <button className="icon" title="Move right" onClick={() => moveTask(t.id, COLUMNS[COLUMNS.findIndex((c) => c.status === col.status) + 1].status)}>→</button>
                    )}
                    {(t.creatorId === user?.id) && (
                      <button className="icon danger" title="Delete" onClick={() => removeTask(t.id)}>×</button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>

      <form className="card inline-form" onSubmit={addTask}>
        <div className="row">
          <input placeholder="Add a task to To Do…" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
          <button className="btn primary">Add task</button>
        </div>
      </form>
    </main>
  );
}
