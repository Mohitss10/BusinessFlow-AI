import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Download,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  CheckSquare,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportToCsv, formatCurrency, formatCurrencyExact } from '../utils/format.js';

const CHART_COLORS = ['#C6A66B', '#78A994', '#51816D', '#D8A85D'];

const MONTHLY_SERIES = [
  { month: 'Jul', revenue: 12400, expenses: 7800, orders: 22 },
  { month: 'Aug', revenue: 14800, expenses: 8300, orders: 28 },
  { month: 'Sep', revenue: 13900, expenses: 7900, orders: 25 },
  { month: 'Oct', revenue: 17200, expenses: 9100, orders: 34 },
  { month: 'Nov', revenue: 19600, expenses: 9800, orders: 39 },
  { month: 'Dec', revenue: 24300, expenses: 11200, orders: 46 },
];

export function OverviewPage() {
  const {
    profile,
    customers,
    orders,
    tasks,
    insights,
    workspaceSnapshot,
    updateTask,
    addInsight,
  } = useWorkspace();
  const { showToast } = useToast();

  const [range, setRange] = useState('6m');
  const [refreshingAi, setRefreshingAi] = useState(false);

  const revenueSeries = useMemo(() => {
    const scale = workspaceSnapshot.totalRevenue > 0 ? Math.max(0.7, workspaceSnapshot.totalRevenue / 14000) : 1;
    const base =
      range === '7d'
        ? MONTHLY_SERIES.slice(-4).map((d, i) => ({
            ...d,
            month: `W${i + 1}`,
            revenue: Math.round(d.revenue * 0.25 * scale),
            expenses: Math.round(d.expenses * 0.25 * scale),
          }))
        : range === '30d'
          ? MONTHLY_SERIES.slice(-4).map((d) => ({
              ...d,
              revenue: Math.round(d.revenue * scale),
              expenses: Math.round(d.expenses * scale),
            }))
          : range === '90d'
            ? MONTHLY_SERIES.slice(-3).map((d) => ({
                ...d,
                revenue: Math.round(d.revenue * scale),
                expenses: Math.round(d.expenses * scale),
              }))
            : MONTHLY_SERIES.map((d) => ({
                ...d,
                revenue: Math.round(d.revenue * scale),
                expenses: Math.round(d.expenses * scale),
              }));
    return base;
  }, [range, workspaceSnapshot.totalRevenue]);

  const categoryData = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      if (o.fulfillmentStatus === 'Cancelled') continue;
      const key = o.category || 'Software';
      map.set(key, (map.get(key) || 0) + (o.total || 0));
    }
    if (map.size === 0) {
      return [
        { name: 'Software', value: 42 },
        { name: 'Enterprise', value: 34 },
        { name: 'Consulting', value: 18 },
        { name: 'Hardware', value: 6 },
      ];
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const recentOrders = orders.slice(0, 6);
  const upcomingTasks = tasks.filter((t) => t.status !== 'Completed').slice(0, 5);

  const activities = useMemo(() => {
    const items = [];
    orders.slice(0, 3).forEach((o) => {
      items.push({
        id: `ord-${o.id}`,
        text: `Order #${o.orderNumber} from ${o.customerName} (${formatCurrency(o.total)})`,
        time: o.orderDate,
        accent: 'bg-primary',
      });
    });
    customers.slice(0, 2).forEach((c) => {
      items.push({
        id: `cust-${c.id}`,
        text: `${c.name} at ${c.company} marked as ${c.status}`,
        time: c.lastContact || 'Recent',
        accent: 'bg-secondary',
      });
    });
    return items;
  }, [orders, customers]);

  const handleToggleTask = async (taskId, currentlyDone) => {
    try {
      await updateTask(taskId, { status: currentlyDone ? 'To Do' : 'Completed' });
      showToast(currentlyDone ? 'Task reopened.' : 'Task marked complete!', 'success');
    } catch {
      showToast('Could not update task status.', 'error');
    }
  };

  const handleRefreshInsights = async () => {
    setRefreshingAi(true);
    try {
      const res = await fetch('/api/assistant/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: workspaceSnapshot }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate insights');
      const first = data.insights?.[0];
      if (first) {
        await addInsight({ ...first, source: 'overview' });
        showToast('Fresh AI business insight added!', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh AI insights.', 'error');
    } finally {
      setRefreshingAi(false);
    }
  };

  const handleExportSummary = () => {
    exportToCsv(
      'businessflow-overview-summary.csv',
      ['Order #', 'Customer', 'Category', 'Date', 'Payment', 'Status', 'Total'],
      orders.map((o) => [o.orderNumber, o.customerName, o.category, o.orderDate, o.paymentStatus, o.fulfillmentStatus, o.total]),
    );
    showToast('Summary exported to CSV.', 'success');
  };

  const firstName = (profile?.fullName || 'Owner').split(' ')[0];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">
            Good to see you, {firstName}
          </h1>
          <p className="text-sm text-secondary-text mt-1">
            Executive snapshot across your revenue pipeline, customers, orders, and tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center p-1 rounded-lg bg-surface border border-border flex-1 sm:flex-initial">
            {['7d', '30d', '90d', '6m'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  range === r ? 'bg-primary-container text-primary' : 'text-secondary-text hover:text-foreground'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportSummary}
            className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground hover:border-border-strong transition inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer flex-1 sm:flex-initial"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Export
          </button>

          <Link
            to="/assistant"
            className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition inline-flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-initial"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Ask AI
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: 'Total Revenue',
            value: formatCurrency(workspaceSnapshot.totalRevenue),
            delta: '+18.2%',
            sub: `${orders.filter((o) => o.paymentStatus === 'Paid').length} paid orders`,
            icon: Wallet,
            accent: 'text-primary bg-primary-container',
          },
          {
            label: 'Total Orders',
            value: String(workspaceSnapshot.orderCount),
            delta: '+12.5%',
            sub: `Avg ${formatCurrency(workspaceSnapshot.avgOrderValue)}`,
            icon: ShoppingBag,
            accent: 'text-secondary bg-secondary-container',
          },
          {
            label: 'Active Customers',
            value: String(workspaceSnapshot.activeCustomers),
            delta: `${workspaceSnapshot.leadCustomers} leads`,
            sub: `${workspaceSnapshot.customerCount} total accounts`,
            icon: Users,
            accent: 'text-success bg-success-container',
          },
          {
            label: 'Open Tasks',
            value: String(workspaceSnapshot.openTasks),
            delta: `${workspaceSnapshot.completedTasks} done`,
            sub: `${workspaceSnapshot.overdueTasks} high / urgent`,
            icon: CheckSquare,
            accent: 'text-warning bg-warning-container',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-border-strong transition min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-secondary-text truncate">{kpi.label}</span>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${kpi.accent}`}>
                <kpi.icon className="w-4 h-4" />
              </div>
            </div>
            <div className="min-w-0">
              <p className="kpi-value text-foreground truncate">
                {kpi.value}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mt-1.5 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-success whitespace-nowrap">
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  {kpi.delta}
                </span>
                <span className="text-muted-text tabular-nums truncate">{kpi.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <div className="flex flex-col min-[460px]:flex-row min-[460px]:items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base text-foreground">Revenue Overview</h2>
              <p className="text-xs text-secondary-text">Settled revenue trend scaled to your active workspace</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success bg-success-container px-2.5 py-1 rounded-full whitespace-nowrap self-start min-[460px]:self-auto shrink-0">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              Healthy trajectory
            </span>
          </div>
          <div className="h-[220px] sm:h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C6A66B" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#C6A66B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-default)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [formatCurrency(Number(value)), 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#C6A66B" strokeWidth={2.5} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-surface border border-border rounded-xl p-4 sm:p-5 flex flex-col min-w-0">
          <div className="mb-3">
            <h2 className="font-display font-semibold text-base text-foreground">Revenue by Category</h2>
            <p className="text-xs text-secondary-text">Share of active order volume</p>
          </div>
          <div className="h-[190px] w-full min-w-0 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3} stroke="none">
                  {categoryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-default)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  formatter={(val) => formatCurrency(Number(val))}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2 mt-2">
            {categoryData.map((cat, idx) => (
              <div key={cat.name} className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-surface-muted min-w-0">
                <span className="flex items-center gap-2 text-secondary-text min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums shrink-0">
                  {formatCurrency(cat.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-foreground">Sales Performance</h2>
            <p className="text-xs text-secondary-text">Monthly closed orders volume</p>
          </div>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-default)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="orders" name="Orders" fill="#78A994" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-foreground">Monthly Comparison</h2>
            <p className="text-xs text-secondary-text">Revenue versus operating expenses</p>
          </div>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-default)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  formatter={(value) => formatCurrency(Number(value))}
                />
                <Bar dataKey="revenue" name="Revenue" fill="#C6A66B" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="expenses" name="Expenses" fill="#51816D" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 bg-surface border border-border rounded-xl p-4 sm:p-5 overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base text-foreground">Recent Orders</h2>
              <p className="text-xs text-secondary-text">Latest customer transactions</p>
            </div>
            <Link to="/orders" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="sm:hidden space-y-2.5">
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-xs text-secondary-text">
                No orders yet. Create an order or load sample data above.
              </p>
            ) : (
              recentOrders.map((o) => (
                <div key={o.id} className="p-3 rounded-lg bg-surface-muted border border-border space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">#{o.orderNumber}</span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                        o.fulfillmentStatus === 'Delivered'
                          ? 'bg-success-container text-on-success-container'
                          : o.fulfillmentStatus === 'Cancelled'
                            ? 'bg-danger-container text-on-danger-container'
                            : o.fulfillmentStatus === 'Shipped'
                              ? 'bg-info-container text-on-info-container'
                              : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {o.fulfillmentStatus}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground text-xs truncate">{o.customerName}</p>
                      <p className="text-[11px] text-muted-text tabular-nums">{o.orderDate}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums shrink-0">
                      {formatCurrencyExact(o.total)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[480px]">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-[0.06em] text-muted-text">
                  <th className="pb-2.5 font-semibold">Order</th>
                  <th className="pb-2.5 font-semibold">Customer</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-secondary-text">
                      No orders yet. Create an order or load sample data above.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-surface-muted/60 transition">
                      <td className="py-3 font-mono text-xs font-semibold text-primary whitespace-nowrap">#{o.orderNumber}</td>
                      <td className="py-3">
                        <p className="font-medium text-foreground text-xs">{o.customerName}</p>
                        <p className="text-[11px] text-muted-text tabular-nums">{o.orderDate}</p>
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                            o.fulfillmentStatus === 'Delivered'
                              ? 'bg-success-container text-on-success-container'
                              : o.fulfillmentStatus === 'Cancelled'
                                ? 'bg-danger-container text-on-danger-container'
                                : o.fulfillmentStatus === 'Shipped'
                                  ? 'bg-info-container text-on-info-container'
                                  : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {o.fulfillmentStatus}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono text-xs font-semibold text-foreground tabular-nums whitespace-nowrap">
                        {formatCurrencyExact(o.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-surface border border-primary/30 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-semibold text-base text-foreground truncate">AI Business Insights</h2>
                  <p className="text-xs text-secondary-text truncate">Live analysis of your workspace</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefreshInsights}
                disabled={refreshingAi}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface-elevated border border-border text-secondary-text hover:text-primary transition disabled:opacity-50 shrink-0 cursor-pointer"
                title="Generate a fresh insight"
              >
                <RefreshCw className={`w-4 h-4 ${refreshingAi ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="space-y-2.5">
              {insights.length === 0 ? (
                <p className="text-xs text-secondary-text py-4">
                  Click the refresh button or ask the AI Assistant to generate executive insights from your records.
                </p>
              ) : (
                insights.slice(0, 3).map((ins) => (
                  <div key={ins.id} className="p-3.5 rounded-lg bg-surface-muted border border-border space-y-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground break-words min-w-0">{ins.title}</p>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                          ins.impact === 'High'
                            ? 'bg-primary-container text-primary'
                            : ins.impact === 'Medium'
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface border border-border text-secondary-text'
                        }`}
                      >
                        {ins.impact}
                      </span>
                    </div>
                    <p className="text-xs text-secondary-text leading-relaxed break-words">{ins.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to="/assistant"
            className="w-full h-10 sm:h-9 rounded-lg bg-primary-container border border-primary/30 text-primary text-xs font-semibold flex items-center justify-center gap-2 hover:bg-primary hover:text-primary-foreground transition whitespace-nowrap"
          >
            Open AI Business Assistant
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground mb-1">Recent Activities</h2>
          <p className="text-xs text-secondary-text mb-4">Latest updates across CRM and fulfillment</p>
          <div className="space-y-3">
            {activities.length === 0 ? (
              <p className="text-xs text-secondary-text py-4">No activity recorded yet.</p>
            ) : (
              activities.map((a) => (
                <div key={a.id} className="flex items-start gap-3">
                  <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${a.accent}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-foreground leading-relaxed break-words">{a.text}</p>
                    <p className="text-[11px] text-muted-text tabular-nums">{a.time}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base text-foreground">Upcoming Tasks</h2>
              <p className="text-xs text-secondary-text">Click to mark complete directly from Overview</p>
            </div>
            <Link to="/tasks" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              Kanban board <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {upcomingTasks.length === 0 ? (
              <p className="text-xs text-secondary-text py-4">All tasks are complete.</p>
            ) : (
              upcomingTasks.map((t) => {
                const done = t.status === 'Completed';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void handleToggleTask(t.id, done)}
                    className="w-full flex items-center justify-between gap-2.5 p-3 rounded-lg bg-surface-muted border border-border hover:border-border-strong transition text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-muted-text shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-semibold truncate ${done ? 'line-through text-muted-text' : 'text-foreground'}`}>
                          {t.title}
                        </p>
                        <p className="text-[11px] text-muted-text truncate">
                          {t.project} · Due {t.dueDate}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                        t.priority === 'Urgent'
                          ? 'bg-danger-container text-on-danger-container'
                          : t.priority === 'High'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-surface border border-border text-secondary-text'
                      }`}
                    >
                      {t.priority}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
