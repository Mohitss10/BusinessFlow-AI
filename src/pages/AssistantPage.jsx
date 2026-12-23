import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Copy,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.js';
import { useToast } from '../components/Toast.jsx';

const QUICK_PROMPTS = [
  { label: 'Revenue drivers', prompt: 'What are my top revenue drivers and which category is performing best?' },
  { label: 'Customer focus', prompt: 'Which customers should I prioritize for renewal or upsell right now?' },
  { label: 'At-risk orders', prompt: 'Summarize any pending, failed, or refunded orders I should follow up on.' },
  { label: 'Task priorities', prompt: 'Review my open tasks and recommend the top 3 priorities for this week.' },
  { label: 'Executive brief', prompt: 'Give me a concise executive briefing on business health and next actions.' },
];

function renderFormattedText(text) {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed;
    const parts = content.split(/(\*\*[^*]+\*\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={j} className="font-semibold text-foreground">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <span key={j}>{seg}</span>;
    });

    if (isBullet) {
      return (
        <div key={i} className="flex items-start gap-2 pl-1">
          <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
          <p className="leading-relaxed">{parts}</p>
        </div>
      );
    }
    return (
      <p key={i} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

export function AssistantPage() {
  const { user } = useAuth();
  const {
    conversations,
    workspaceSnapshot,
    createConversation,
    renameConversation,
    deleteConversation,
    addMessage,
    updateMessageMeta,
    addInsight,
  } = useWorkspace();
  const { showToast } = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true));
  const [historyQuery, setHistoryQuery] = useState('');
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [composer, setComposer] = useState('');
  const [thinking, setThinking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [lastFollowUp, setLastFollowUp] = useState('');

  const scrollEndRef = useRef(null);

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId]);

  useEffect(() => {
    if (!user || !activeConvId) {
      setMessages([]);
      return;
    }
    const path = `users/${user.uid}/conversations/${activeConvId}/messages`;
    const q = query(
      collection(db, path),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path),
    );
    return () => unsub();
  }, [user, activeConvId]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, thinking]);

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return q ? conversations.filter((c) => c.title.toLowerCase().includes(q)) : conversations;
  }, [conversations, historyQuery]);

  const handleNewChat = async () => {
    try {
      const id = await createConversation('New Business Analysis');
      setActiveConvId(id);
      setErrorMsg('');
      setLastFollowUp('');
    } catch {
      showToast('Could not start a new conversation.', 'error');
    }
  };

  const sendPrompt = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    setErrorMsg('');
    setComposer('');
    setThinking(true);
    setLastFollowUp('');

    try {
      let convId = activeConvId;
      if (!convId) {
        const title = trimmed.slice(0, 48);
        convId = await createConversation(title);
        setActiveConvId(convId);
      } else if (messages.length === 0) {
        await renameConversation(convId, trimmed.slice(0, 48));
      }

      await addMessage(convId, { role: 'user', content: trimmed });

      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 4000),
      }));

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          context: workspaceSnapshot,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Assistant service returned an error.');
      }

      await addMessage(convId, {
        role: 'assistant',
        content: data.reply || 'I analyzed your workspace snapshot.',
        metrics: data.metrics ?? [],
      });

      if (data.followUpPrompt) setLastFollowUp(data.followUpPrompt);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Business Assistant.');
    } finally {
      setThinking(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(composer);
    }
  };

  const handleCopy = async (content) => {
    try {
      await navigator.clipboard.writeText(content);
      showToast('Copied response to clipboard.', 'success');
    } catch {
      showToast('Could not copy text.', 'error');
    }
  };

  const handleSaveInsight = async (msg) => {
    if (!activeConvId) return;
    try {
      await addInsight({
        title: msg.content.replace(/[*#]/g, '').slice(0, 72) + (msg.content.length > 72 ? '…' : ''),
        summary: msg.content.replace(/[*#]/g, '').slice(0, 400),
        impact: 'High',
        category: 'AI Advisor',
        source: 'assistant',
      });
      await updateMessageMeta(activeConvId, msg.id, { savedAsInsight: true });
      showToast('Saved to AI Business Insights.', 'success');
    } catch {
      showToast('Could not save insight.', 'error');
    }
  };

  const handleFeedback = async (msg, value) => {
    if (!activeConvId) return;
    const next = msg.feedback === value ? 'none' : value;
    try {
      await updateMessageMeta(activeConvId, msg.id, { feedback: next });
    } catch {
      showToast('Could not record feedback.', 'error');
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameTarget.title.trim()) return;
    try {
      await renameConversation(renameTarget.id, renameTarget.title.trim());
      showToast('Conversation renamed.', 'success');
    } catch {
      showToast('Could not rename conversation.', 'error');
    } finally {
      setRenameTarget(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteConversation(deleteTarget.id);
      if (activeConvId === deleteTarget.id) setActiveConvId(null);
      showToast('Conversation deleted.', 'success');
    } catch {
      showToast('Could not delete conversation.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');

  const selectConversation = (id) => {
    setActiveConvId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="relative h-[calc(100dvh-82px)] sm:h-[calc(100dvh-100px)] lg:h-[calc(100dvh-116px)] min-h-[480px] sm:min-h-[540px] flex rounded-xl border border-border bg-surface overflow-hidden">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close conversation history"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-40 lg:hidden cursor-pointer"
        />
      )}

      {sidebarOpen && (
        <aside className="fixed lg:static inset-y-0 left-0 z-50 lg:z-auto w-[280px] max-w-[85vw] lg:w-72 h-dvh lg:h-full border-r border-border bg-sidebar flex flex-col shrink-0 shadow-2xl lg:shadow-none">
          <div className="p-3.5 border-b border-border flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="flex-1 h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Analysis
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-lg text-secondary-text hover:text-foreground hover:bg-surface-elevated cursor-pointer"
              aria-label="Collapse conversation history"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-text absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Filter threads..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-muted-text focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-text space-y-2">
                <MessageSquare className="w-5 h-5 mx-auto opacity-50" />
                <p>No conversations yet.</p>
              </div>
            ) : (
              filteredConversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition ${
                    activeConvId === c.id
                      ? 'bg-primary-container border border-primary/25 text-foreground'
                      : 'text-secondary-text hover:bg-surface-elevated hover:text-foreground border border-transparent'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{c.title}</p>
                    <p className="text-[11px] text-muted-text truncate mt-0.5">
                      {c.lastMessagePreview || `${c.messageCount} messages`}
                    </p>
                  </div>
                  <div
                    className={`items-center gap-0.5 shrink-0 ${
                      activeConvId === c.id ? 'flex' : 'flex lg:hidden lg:group-hover:flex'
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setRenameTarget({ id: c.id, title: c.title })}
                      className="p-1 rounded text-muted-text hover:text-foreground cursor-pointer"
                      aria-label="Rename conversation"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: c.id, title: c.title })}
                      className="p-1 rounded text-muted-text hover:text-danger cursor-pointer"
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-14 px-3 sm:px-4 border-b border-border flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-secondary-text hover:text-foreground hover:bg-surface-elevated cursor-pointer shrink-0"
                aria-label="Open history sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="w-8 h-8 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-sm text-foreground truncate">AI Business Assistant</h1>
              <p className="hidden sm:block text-[11px] text-secondary-text truncate">Connected to your live workspace metrics</p>
            </div>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-success-container text-on-success-container shrink-0 whitespace-nowrap">
            {thinking ? 'Analyzing...' : 'Live Context'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5">
          {messages.length === 0 && !thinking ? (
            <div className="max-w-2xl mx-auto py-4 sm:py-10 space-y-5 sm:space-y-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-primary-container border border-primary/30 text-primary flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display font-bold text-lg sm:text-2xl text-foreground">
                  Ask anything about your business
                </h2>
                <p className="text-xs sm:text-sm text-secondary-text max-w-lg mx-auto leading-relaxed">
                  Get revenue breakdowns, renewal priorities, failed-payment follow-ups, and weekly task recommendations grounded in your live records.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 text-left">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => void sendPrompt(qp.prompt)}
                    className="p-3.5 rounded-xl bg-surface-elevated border border-border hover:border-primary/50 transition text-left space-y-1 cursor-pointer min-w-0"
                  >
                    <p className="text-xs font-semibold text-primary">{qp.label}</p>
                    <p className="text-xs text-secondary-text leading-snug">{qp.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[94%] sm:max-w-[82%] rounded-xl px-3.5 sm:px-4 py-3 sm:py-3.5 space-y-3 break-words min-w-0 ${
                      msg.role === 'user'
                        ? 'bg-primary-container border border-primary/30 text-foreground text-sm'
                        : 'bg-surface-elevated border border-border text-secondary-text text-sm'
                    }`}
                  >
                    <div className="space-y-1.5">{renderFormattedText(msg.content)}</div>

                    {msg.role === 'assistant' && msg.metrics && msg.metrics.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                        {msg.metrics.map((m, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg bg-background border border-border min-w-0">
                            <p className="text-[10px] uppercase tracking-[0.05em] text-muted-text truncate">{m.label}</p>
                            <p className="font-display font-bold text-sm text-foreground tabular-nums mt-0.5 truncate">{m.value}</p>
                            <p className={`text-[11px] font-medium truncate ${m.positive ? 'text-success' : 'text-danger'}`}>{m.change}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-border/70">
                        <button type="button" onClick={() => void handleCopy(msg.content)} className="px-2 py-1 rounded text-[11px] text-muted-text hover:text-foreground inline-flex items-center gap-1 cursor-pointer">
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        {lastUserMessage && (
                          <button type="button" onClick={() => void sendPrompt(lastUserMessage.content)} className="px-2 py-1 rounded text-[11px] text-muted-text hover:text-foreground inline-flex items-center gap-1 cursor-pointer">
                            <RefreshCw className="w-3 h-3" /> Regenerate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleFeedback(msg, 'helpful')}
                          className={`p-1.5 rounded cursor-pointer ${msg.feedback === 'helpful' ? 'text-success' : 'text-muted-text hover:text-foreground'}`}
                          aria-label="Mark helpful"
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(msg, 'not_helpful')}
                          className={`p-1.5 rounded cursor-pointer ${msg.feedback === 'not_helpful' ? 'text-danger' : 'text-muted-text hover:text-foreground'}`}
                          aria-label="Mark not helpful"
                        >
                          <ThumbsDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => !msg.savedAsInsight && void handleSaveInsight(msg)}
                          className={`ml-auto px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                            msg.savedAsInsight ? 'text-primary font-semibold' : 'text-muted-text hover:text-primary'
                          }`}
                        >
                          {msg.savedAsInsight ? <BookmarkCheck className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
                          {msg.savedAsInsight ? 'Saved' : 'Save insight'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="flex justify-start">
                  <div className="bg-surface-elevated border border-border rounded-xl px-4 py-3 flex items-center gap-2 text-xs text-secondary-text">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    Analyzing your live workspace snapshot...
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-danger-container border border-danger/40 text-on-danger-container text-xs flex items-center justify-between gap-3">
                  <span>{errorMsg}</span>
                  <button type="button" onClick={() => setErrorMsg('')} className="text-on-danger-container cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {lastFollowUp && !thinking && (
                <div className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => void sendPrompt(lastFollowUp)}
                    className="px-3.5 py-2 rounded-xl sm:rounded-full bg-primary-container/60 border border-primary/30 text-xs text-primary text-left hover:bg-primary-container transition cursor-pointer max-w-full"
                  >
                    Suggested: {lastFollowUp}
                  </button>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>

        <div className="p-3 sm:p-4 border-t border-border bg-sidebar/50 shrink-0">
          <div className="max-w-3xl mx-auto flex items-end gap-2 bg-background border border-border rounded-xl p-2 focus-within:border-primary transition">
            <textarea
              rows={1}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about revenue trends, top customers, pending orders, or weekly task focus..."
              className="flex-1 bg-transparent resize-none px-2 py-1.5 text-sm text-foreground placeholder:text-muted-text focus:outline-none max-h-32"
            />
            <button
              type="button"
              onClick={() => void sendPrompt(composer)}
              disabled={!composer.trim() || thinking}
              className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition shrink-0 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {renameTarget && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4" onClick={() => setRenameTarget(null)}>
          <div className="w-full max-w-sm bg-surface-elevated border border-border rounded-xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-base text-foreground">Rename conversation</h3>
            <input
              autoFocus
              value={renameTarget.title}
              onChange={(e) => setRenameTarget({ ...renameTarget, title: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && void handleRenameSubmit()}
              className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">Cancel</button>
              <button type="button" onClick={handleRenameSubmit} className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">Save</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-sm bg-surface-elevated border border-border rounded-xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-base text-foreground">Delete conversation?</h3>
            <p className="text-xs text-secondary-text">Permanently remove “{deleteTarget.title}”?</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">Cancel</button>
              <button type="button" onClick={handleDeleteConfirm} className="h-9 px-3.5 rounded-lg bg-danger text-white text-xs font-semibold cursor-pointer">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
