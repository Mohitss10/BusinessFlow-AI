import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Kanban,
  List,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { getInitials, makeSafeId, todayIsoDate } from '../utils/format.js';

const COLUMNS = ['To Do', 'In Progress', 'In Review', 'Completed'];

export function TasksPage() {
  const { tasks, team, profile, addTask, updateTask, deleteTask } = useWorkspace();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [viewMode, setViewMode] = useState('board');
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dropColumn, setDropColumn] = useState(null);
  const [activeTask, setActiveTask] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'To Do',
    priority: 'Medium',
    assignee: 'Alex Mercer',
    project: 'Core Platform',
    dueDate: todayIsoDate(),
  });

  const assignees = useMemo(() => {
    const names = new Set(team.map((m) => m.name));
    tasks.forEach((t) => t.assignee && names.add(t.assignee));
    return Array.from(names);
  }, [team, tasks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'All' && t.assignee !== assigneeFilter) return false;
      if (q && !`${t.title} ${t.project} ${t.assignee}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, query, priorityFilter, assigneeFilter]);

  const kpis = useMemo(() => {
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const urgent = tasks.filter((t) => t.status !== 'Completed' && (t.priority === 'Urgent' || t.priority === 'High')).length;
    return { total: tasks.length, inProgress, completed, urgent };
  }, [tasks]);

  const handleDragStart = (e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDrop = async (status) => {
    setDropColumn(null);
    const id = draggedTaskId;
    setDraggedTaskId(null);
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (!task || task.status === status) return;
    try {
      await updateTask(id, { status });
      if (activeTask?.id === id) setActiveTask({ ...task, status });
      showToast(`Moved “${task.title}” to ${status}.`, 'success');
    } catch {
      showToast('Failed to move task.', 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addTask({
        ...form,
        subtasks: [],
        comments: [],
        attachmentsCount: 0,
        orderIndex: tasks.length,
      });
      setCreateOpen(false);
      setForm({ ...form, title: '', description: '' });
      showToast('Task created.', 'success');
    } catch {
      showToast('Could not create task.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSubtask = async (task, subtaskId) => {
    const nextSubs = (task.subtasks ?? []).map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s));
    await updateTask(task.id, { subtasks: nextSubs });
    setActiveTask({ ...task, subtasks: nextSubs });
  };

  const handleAddSubtask = async () => {
    if (!activeTask || !newSubtask.trim()) return;
    if ((activeTask.subtasks?.length ?? 0) >= 25) {
      showToast('Maximum of 25 subtasks per task.', 'error');
      return;
    }
    const nextSubs = [...(activeTask.subtasks ?? []), { id: makeSafeId('sub'), title: newSubtask.trim(), done: false }];
    await updateTask(activeTask.id, { subtasks: nextSubs });
    setActiveTask({ ...activeTask, subtasks: nextSubs });
    setNewSubtask('');
  };

  const handleAddComment = async () => {
    if (!activeTask || !newComment.trim()) return;
    if ((activeTask.comments?.length ?? 0) >= 30) {
      showToast('Maximum of 30 comments per task.', 'error');
      return;
    }
    const nextComments = [
      ...(activeTask.comments ?? []),
      {
        id: makeSafeId('cmt'),
        author: profile?.fullName || 'Workspace Owner',
        text: newComment.trim(),
        createdAt: todayIsoDate(),
      },
    ];
    await updateTask(activeTask.id, { comments: nextComments });
    setActiveTask({ ...activeTask, comments: nextComments });
    setNewComment('');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTask(deleteTarget.id);
      if (activeTask?.id === deleteTarget.id) setActiveTask(null);
      showToast('Task deleted.', 'success');
    } catch {
      showToast('Could not delete task.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const priorityBadge = (priority) =>
    priority === 'Urgent'
      ? 'bg-danger-container text-on-danger-container'
      : priority === 'High'
        ? 'bg-warning-container text-on-warning-container'
        : priority === 'Medium'
          ? 'bg-primary-container text-primary'
          : 'bg-surface-muted text-secondary-text border border-border';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">Tasks</h1>
          <p className="text-sm text-secondary-text mt-1">Drag cards across stages, track subtasks, and collaborate with your team.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition inline-flex items-center justify-center gap-2 w-full sm:w-auto whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          New Task
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Tasks', value: kpis.total, icon: Kanban, accent: 'bg-primary-container text-primary' },
          { label: 'In Progress', value: kpis.inProgress, icon: Clock, accent: 'bg-info-container text-info' },
          { label: 'Completed', value: kpis.completed, icon: CheckCircle2, accent: 'bg-success-container text-success' },
          { label: 'High / Urgent Open', value: kpis.urgent, icon: Circle, accent: 'bg-danger-container text-danger' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-xs font-medium text-secondary-text truncate">{kpi.label}</p>
              <p className="kpi-value text-foreground mt-1 truncate">{kpi.value}</p>
            </div>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${kpi.accent}`}>
              <kpi.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 min-w-0">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search task title, project..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-muted-text focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground cursor-pointer">
              <option value="All">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground cursor-pointer">
              <option value="All">All Assignees</option>
              {assignees.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-2">
          <span className="lg:hidden text-xs text-muted-text tabular-nums">{filtered.length} tasks</span>
          <div className="flex items-center p-1 rounded-lg bg-background border border-border shrink-0">
            <button type="button" onClick={() => setViewMode('board')} className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${viewMode === 'board' ? 'bg-surface-elevated text-primary' : 'text-muted-text'}`}>
              <Kanban className="w-3.5 h-3.5 shrink-0" /> Board
            </button>
            <button type="button" onClick={() => setViewMode('list')} className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${viewMode === 'list' ? 'bg-surface-elevated text-primary' : 'text-muted-text'}`}>
              <List className="w-3.5 h-3.5 shrink-0" /> List
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div
                key={col}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropColumn(col);
                }}
                onDragLeave={() => setDropColumn(null)}
                onDrop={() => void handleDrop(col)}
                className={`rounded-xl bg-surface/60 border p-3 space-y-3 min-h-[120px] md:min-h-[260px] min-w-0 transition ${
                  dropColumn === col ? 'border-primary bg-primary-container/15' : 'border-border'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display font-semibold text-sm text-foreground">{col}</h2>
                  <span className="text-[11px] font-mono font-semibold text-secondary-text bg-surface px-2 py-0.5 rounded-full border border-border tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((t) => {
                    const doneSubs = (t.subtasks ?? []).filter((s) => s.done).length;
                    const totalSubs = t.subtasks?.length ?? 0;
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, t.id)}
                        onClick={() => setActiveTask(t)}
                        className="p-3.5 rounded-lg bg-surface-elevated border border-border hover:border-primary/50 transition cursor-grab active:cursor-grabbing space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${priorityBadge(t.priority)}`}>
                            {t.priority}
                          </span>
                          <span className="text-[11px] text-muted-text truncate">{t.project}</span>
                        </div>
                        <p className="text-xs font-semibold text-foreground leading-snug">{t.title}</p>
                        <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-text">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-[10px] font-bold">
                              {getInitials(t.assignee || 'BF')}
                            </div>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Calendar className="w-3 h-3" />
                              {t.dueDate.slice(5)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {totalSubs > 0 && <span className="tabular-nums font-mono">{doneSubs}/{totalSubs}</span>}
                            {(t.comments?.length ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <MessageSquare className="w-3 h-3" /> {t.comments?.length}
                              </span>
                            )}
                            {(t.attachmentsCount ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <Paperclip className="w-3 h-3" /> {t.attachmentsCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <p className="py-8 text-center text-xs text-muted-text">Drop a task here</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-surface border border-border rounded-xl p-10 text-center text-sm text-secondary-text">
                No matching tasks found.
              </div>
            ) : (
              filtered.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setActiveTask(t)}
                  className="bg-surface border border-border rounded-xl p-4 space-y-2.5 cursor-pointer hover:border-border-strong transition min-w-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground leading-snug min-w-0 break-words">{t.title}</p>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 whitespace-nowrap ${priorityBadge(t.priority)}`}>
                      {t.priority}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary-text">
                    <span>{t.project}</span>
                    <span>·</span>
                    <span>{t.status}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-border text-xs text-muted-text">
                    <span className="truncate">{t.assignee}</span>
                    <span className="tabular-nums shrink-0">{t.dueDate}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block bg-surface border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[680px]">
                <thead>
                  <tr className="border-b border-border bg-surface-muted/50 text-[11px] uppercase tracking-[0.06em] text-muted-text">
                    <th className="py-3 pl-5 font-semibold">Task</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold">Priority</th>
                    <th className="py-3 px-3 font-semibold">Assignee</th>
                    <th className="py-3 pr-5 pl-3 font-semibold text-right">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((t) => (
                    <tr key={t.id} onClick={() => setActiveTask(t)} className="hover:bg-surface-muted/60 transition cursor-pointer">
                      <td className="py-3.5 pl-5">
                        <p className="text-xs font-semibold text-foreground">{t.title}</p>
                        <p className="text-[11px] text-muted-text">{t.project}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-secondary-text whitespace-nowrap">{t.status}</td>
                      <td className="py-3.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${priorityBadge(t.priority)}`}>{t.priority}</span>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-foreground whitespace-nowrap">{t.assignee}</td>
                      <td className="py-3.5 pr-5 pl-3 text-right text-xs text-muted-text tabular-nums whitespace-nowrap">{t.dueDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTask && (
        <div className="fixed inset-0 z-[70] bg-black/55 flex justify-end" onClick={() => setActiveTask(null)}>
          <div className="w-full sm:max-w-md bg-surface-elevated border-l border-border h-dvh overflow-y-auto p-4 sm:p-6 pb-8 flex flex-col gap-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${priorityBadge(activeTask.priority)}`}>
                  {activeTask.priority}
                </span>
                <h2 className="font-display font-bold text-lg text-foreground mt-2">{activeTask.title}</h2>
                <p className="text-xs text-secondary-text mt-0.5">{activeTask.project} · Due {activeTask.dueDate}</p>
              </div>
              <button type="button" onClick={() => setActiveTask(null)} className="text-secondary-text hover:text-foreground cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Stage</label>
              <select
                value={activeTask.status}
                onChange={async (e) => {
                  const nextStatus = e.target.value;
                  await updateTask(activeTask.id, { status: nextStatus });
                  setActiveTask({ ...activeTask, status: nextStatus });
                  showToast(`Task moved to ${nextStatus}.`, 'success');
                }}
                className="w-full h-9 px-3 rounded-lg bg-surface border border-border text-xs text-foreground focus:outline-none focus:border-primary"
              >
                {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <p className="text-xs text-secondary-text leading-relaxed bg-surface border border-border rounded-lg p-3.5">
              {activeTask.description || 'No description provided.'}
            </p>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Subtasks</p>
              <div className="space-y-1.5">
                {(activeTask.subtasks ?? []).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void handleToggleSubtask(activeTask, s.id)}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-surface border border-border text-left cursor-pointer"
                  >
                    {s.done ? <CheckCircle2 className="w-4 h-4 text-success shrink-0" /> : <Circle className="w-4 h-4 text-muted-text shrink-0" />}
                    <span className={`text-xs ${s.done ? 'line-through text-muted-text' : 'text-foreground'}`}>{s.title}</span>
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void handleAddSubtask())}
                  placeholder="Add subtask..."
                  className="flex-1 h-8 px-3 rounded-lg bg-background border border-border text-xs text-foreground"
                />
                <button type="button" onClick={() => void handleAddSubtask()} className="h-8 px-3 rounded-lg bg-surface border border-border text-xs font-semibold text-primary cursor-pointer">
                  Add
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Comments</p>
              <div className="space-y-2">
                {(activeTask.comments ?? []).map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-surface border border-border text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-foreground">{c.author}</span>
                      <span className="text-[10px] text-muted-text tabular-nums">{c.createdAt}</span>
                    </div>
                    <p className="text-secondary-text leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void handleAddComment())}
                  placeholder="Write a comment..."
                  className="flex-1 h-8 px-3 rounded-lg bg-background border border-border text-xs text-foreground"
                />
                <button type="button" onClick={() => void handleAddComment()} className="h-8 px-2.5 rounded-lg bg-primary text-primary-foreground cursor-pointer">
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-border">
              <button
                type="button"
                onClick={() => setDeleteTarget(activeTask)}
                className="w-full h-9 rounded-lg bg-danger-container text-on-danger-container text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Task
              </button>
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-surface-elevated border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-foreground">Create Task</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-secondary-text hover:text-foreground cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Description</label>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full p-3 rounded-lg bg-background border border-border text-sm text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Stage</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground">
                  {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Priority</label>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Assignee</label>
                <input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Due Date</label>
                <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Project</label>
              <input value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground" />
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-10 sm:h-9 px-4 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 sm:h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">
                {saving ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[90] bg-black/65 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-sm bg-surface-elevated border border-border rounded-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-base text-foreground">Delete task?</h3>
            <p className="text-xs text-secondary-text">Remove <span className="font-semibold text-foreground">{deleteTarget.title}</span> permanently?</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">Cancel</button>
              <button type="button" onClick={handleDelete} className="h-9 px-3.5 rounded-lg bg-danger text-white text-xs font-semibold cursor-pointer">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
