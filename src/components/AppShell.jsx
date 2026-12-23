import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Check,
  CheckSquare,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { formatCurrency, getInitials } from '../utils/format.js';
import { BrandLogo } from './BrandLogo.jsx';
import { useToast } from './Toast.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES = {
  '/': 'Overview Dashboard',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/tasks': 'Tasks',
  '/analytics': 'Analytics',
  '/assistant': 'AI Business Assistant',
  '/settings': 'Settings',
};

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const {
    profile,
    customers,
    orders,
    tasks,
    notifications,
    hasSeeded,
    loading,
    theme,
    compactSidebar,
    setThemeMode,
    loadSampleData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const pageTitle = ROUTE_TITLES[location.pathname] || 'Overview';
  const displayName = profile?.fullName || user?.displayName || 'Workspace Owner';
  const displayEmail = profile?.email || user?.email || '';

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen && !searchOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen, searchOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { customers: customers.slice(0, 3), orders: orders.slice(0, 3), tasks: tasks.slice(0, 3) };
    return {
      customers: customers
        .filter((c) => `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(q))
        .slice(0, 4),
      orders: orders
        .filter((o) => `${o.orderNumber} ${o.customerName} ${o.category ?? ''}`.toLowerCase().includes(q))
        .slice(0, 4),
      tasks: tasks
        .filter((t) => `${t.title} ${t.project} ${t.assignee}`.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [searchQuery, customers, orders, tasks]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const created = await loadSampleData();
      showToast(created ? 'Sample business workspace loaded!' : 'Sample data was already loaded.', 'success');
    } catch {
      showToast('Could not load sample data. Please verify your email and try again.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const toggleTheme = () => {
    void setThemeMode(theme === 'dark' ? 'light' : 'dark');
  };

  const isEmptyWorkspace = !loading && !hasSeeded && customers.length === 0 && orders.length === 0 && tasks.length === 0;

  return (
    <div className="min-h-dvh bg-background text-foreground flex w-full max-w-full overflow-x-clip">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/55 backdrop-blur-[1px] z-40 lg:hidden cursor-pointer"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-dvh lg:h-screen bg-sidebar border-r border-border flex flex-col transition-transform lg:transition-[width] duration-200 shrink-0 w-[260px] max-w-[85vw] ${
          compactSidebar ? 'lg:w-[76px]' : 'lg:w-[240px]'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div
          className={`h-14 sm:h-16 border-b border-border flex items-center justify-between px-4 ${
            compactSidebar ? 'lg:justify-center lg:px-2' : 'lg:px-5'
          }`}
        >
          <NavLink to="/" className="focus:outline-none min-w-0">
            <span className={compactSidebar ? 'lg:hidden' : ''}>
              <BrandLogo />
            </span>
            {compactSidebar && (
              <span className="hidden lg:inline-flex">
                <BrandLogo compact />
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-secondary-text hover:text-foreground hover:bg-surface-elevated cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto overscroll-contain">
          <div
            className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text ${
              compactSidebar ? 'lg:hidden' : ''
            }`}
          >
            Workspace
          </div>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={compactSidebar ? label : undefined}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
                  compactSidebar ? 'lg:justify-center lg:px-2' : ''
                } ${
                  isActive
                    ? 'bg-primary-container text-primary border border-primary/25'
                    : 'text-secondary-text hover:text-foreground hover:bg-surface-elevated border border-transparent'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className={compactSidebar ? 'lg:hidden' : ''}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={`p-3 border-t border-border ${compactSidebar ? 'lg:hidden' : ''}`}>
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-surface border border-border">
            <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-xs font-bold shrink-0">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
              <p className="text-xs text-secondary-text truncate">{profile?.plan || 'Growth'} Plan</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-sidebar/90 backdrop-blur-md border-b border-border px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-secondary-text hover:text-foreground hover:bg-surface-elevated cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-muted-text min-w-0">
                <span className="hidden md:inline whitespace-nowrap shrink-0">BusinessFlow AI</span>
                <span className="hidden md:inline shrink-0">/</span>
                <span className="text-foreground font-semibold text-sm md:text-xs truncate">{pageTitle}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2.5 h-9 px-3 rounded-lg bg-surface border border-border text-secondary-text hover:text-foreground hover:border-border-strong transition text-sm cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="pr-2 md:pr-4 text-xs whitespace-nowrap">Search workspace...</span>
              <kbd className="hidden md:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-muted border border-border text-muted-text">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="sm:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface border border-border text-secondary-text hover:text-foreground cursor-pointer"
              aria-label="Search workspace"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface border border-border text-secondary-text hover:text-foreground hover:border-border-strong transition cursor-pointer"
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Switch to Warm Alabaster light mode' : 'Switch to Midnight Emerald dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface border border-border text-secondary-text hover:text-foreground hover:border-border-strong transition cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-3 top-[60px] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-80 bg-surface-elevated border border-border rounded-xl shadow-2xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                    <span className="text-sm font-semibold text-foreground">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs font-medium text-primary hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-secondary-text text-center">You’re all caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-surface transition cursor-pointer ${
                            n.read ? 'opacity-70' : ''
                          }`}
                        >
                          <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-border' : 'bg-primary'}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground">{n.title}</p>
                            <p className="text-xs text-secondary-text mt-0.5 leading-relaxed">{n.message}</p>
                          </div>
                          {!n.read && <Check className="w-3.5 h-3.5 text-muted-text shrink-0 mt-0.5" />}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 p-1 md:pr-2.5 rounded-lg bg-surface border border-border hover:border-border-strong transition cursor-pointer min-h-[36px]"
              >
                <div className="w-7 h-7 rounded-md bg-primary-container text-primary flex items-center justify-center text-xs font-bold shrink-0">
                  {getInitials(displayName)}
                </div>
                <span className="hidden md:inline text-xs font-semibold text-foreground max-w-[110px] truncate">
                  {displayName}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-surface-elevated border border-border rounded-xl shadow-2xl py-1.5 z-50">
                  <div className="px-3.5 py-2.5 border-b border-border">
                    <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                    <p className="text-xs text-secondary-text truncate">{displayEmail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-secondary-text hover:text-foreground hover:bg-surface flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                    Workspace Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void handleSignOut();
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-danger hover:bg-danger-container/50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {isEmptyWorkspace && (
          <div className="mx-3 sm:mx-4 lg:mx-6 mt-3 sm:mt-4 p-3.5 sm:p-4 rounded-xl bg-surface border border-primary/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">Your workspace is ready</h2>
                <p className="text-xs text-secondary-text mt-0.5 leading-relaxed">
                  Start adding your own records or load the sample business dataset to explore charts, CRM, orders, tasks, and AI insights.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
            </button>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-4 md:p-5 lg:p-6 min-w-0 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {searchOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-6 sm:pt-[12vh] px-3 sm:px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[85dvh] flex flex-col bg-surface-elevated border border-border rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
              <Search className="w-4 h-4 text-secondary-text shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customers, orders, tasks..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-text focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs font-mono px-1.5 py-0.5 rounded bg-surface-muted border border-border text-muted-text cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="flex-1 max-h-96 overflow-y-auto p-2 space-y-3">
              {searchResults.customers.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">
                    Customers
                  </div>
                  {searchResults.customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate('/customers');
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-surface flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{c.name}</p>
                        <p className="text-xs text-secondary-text truncate">{c.company}</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-primary shrink-0">{formatCurrency(c.totalSpent)}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.orders.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">
                    Orders
                  </div>
                  {searchResults.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate('/orders');
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-surface flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground font-mono truncate">#{o.orderNumber}</p>
                        <p className="text-xs text-secondary-text truncate">{o.customerName}</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-foreground shrink-0">{formatCurrency(o.total)}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.tasks.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">
                    Tasks
                  </div>
                  {searchResults.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate('/tasks');
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-surface flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{t.title}</p>
                        <p className="text-xs text-secondary-text truncate">{t.project} · {t.assignee}</p>
                      </div>
                      <span className="text-[11px] text-secondary-text shrink-0 whitespace-nowrap">{t.status}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.customers.length === 0 &&
                searchResults.orders.length === 0 &&
                searchResults.tasks.length === 0 && (
                  <p className="p-6 text-center text-sm text-secondary-text">No matches found for “{searchQuery}”.</p>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
