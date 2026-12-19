import { FormEvent, useState } from 'react';
import { api, ApiError, Project, Task, TaskStatus, User } from '../api';
import Modal from './Modal';
import { useToast } from './Toast';

interface Props {
  task?: Task;
  project: Project;
  members: (User & { role: string })[];
  defaultStatus?: TaskStatus;
  canDelete: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'DONE', label: 'Done' },
];

export default function TaskModal({ task, project, members, defaultStatus, canDelete, onClose, onSaved }: Props) {
  const toast = useToast();
  const isEdit = Boolean(task);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus ?? 'TODO');
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      assigneeId: assigneeId || null,
    };
    try {
      if (isEdit && task) {
        await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ ...payload, status }) });
        toast.show('Task updated', 'success');
      } else {
        const created = await api<{ task: Task }>(`/projects/${project.id}/tasks`, {
          method: 'POST',
          body: JSON.stringify({ title: payload.title, description: payload.description ?? undefined, assigneeId: payload.assigneeId }),
        });
        // The API always creates in To Do, so move it to the chosen column if needed.
        if (status !== 'TODO') {
          await api(`/tasks/${created.task.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
        }
        toast.show('Task added', 'success');
      }
      onSaved();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Could not save task', 'error');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!task || !confirm('Delete this task?')) return;
    try {
      await api(`/tasks/${task.id}`, { method: 'DELETE' });
      toast.show('Task deleted', 'success');
      onSaved();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Could not delete task', 'error');
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit task' : 'New task'}
      onClose={onClose}
      footer={
        <div className="modal-actions split">
          {isEdit && canDelete ? <button className="btn danger-outline" onClick={remove} type="button">Delete</button> : <span />}
          <div className="gap">
            <button className="btn" type="button" onClick={onClose}>Cancel</button>
            <button className="btn primary" form="task-form" disabled={busy || !title.trim()}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add task'}</button>
          </div>
        </div>
      }
    >
      <form id="task-form" className="form" onSubmit={submit}>
        <label className="field">
          <span>Title</span>
          <input autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" />
        </label>
        <label className="field">
          <span>Description <em className="hint">optional</em></span>
          <textarea rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add context, links or acceptance criteria" />
        </label>
        <div className="two-col">
          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Assignee</span>
            <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        </div>
      </form>
    </Modal>
  );
}
