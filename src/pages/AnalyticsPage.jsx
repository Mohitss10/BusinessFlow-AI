import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Download,
  FileText,
  Printer,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportToCsv, formatCurrency, formatCurrencyExact } from '../utils/format.js';

const COLORS = ['#C6A66B', '#78A994', '#51816D', '#D8A85D'];

const BASE_TREND = [
  { label: 'Jul', current: 12400, previous: 9800, active: 32, newLeads: 14 },
  { label: 'Aug', current: 14800, previous: 11200, active: 38, newLeads: 19 },
  { label: 'Sep', current: 13900, previous: 12000, active: 41, newLeads: 16 },
  { label: 'Oct', current: 17200, previous: 13400, active: 47, newLeads: 22 },
  { label: 'Nov', current: 19600, previous: 15100, active: 53, newLeads: 25 },
  { label: 'Dec', current: 24300, previous: 18200, active: 61, newLeads: 31 },
];

export function AnalyticsPage() {
  const { customers, orders, insights, workspaceSnapshot, addInsight } = useWorkspace();
  const { showToast } = useToast();

  const [granularity, setGranularity] = useState('Monthly');
  const [comparePeriod, setComparePeriod] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const revenueSeries = useMemo(() => {
    const scale = workspaceSnapshot.totalRevenue > 0 ? Math.max(0.7, workspaceSnapshot.totalRevenue / 14000) : 1;
    const factor = granularity === 'Daily' ? 0.08 : granularity === 'Weekly' ? 0.3 : 1;
    return BASE_TREND.map((d, i) => ({
      label: granularity === 'Daily' ? `D${i + 1}` : granularity === 'Weekly' ? `W${i + 1}` : d.label,
      current: Math.round(d.current * scale * factor),
      previous: Math.round(d.previous * scale * factor),
      active: d.active,
      newLeads: d.newLeads,
    }));
  }, [granularity, workspaceSnapshot.totalRevenue]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      if (o.fulfillmentStatus === 'Cancelled') return;
      const cat = o.category || 'Software';
      map.set(cat, (map.get(cat) || 0) + o.total);
    });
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

  const orderStatusPerf = useMemo(() => {
    const statuses = ['Delivered', 'Shipped', 'Processing', 'Pending', 'Cancelled'];
    return statuses.map((status) => ({
      status,
      count: orders.filter((o) => o.fulfillmentStatus === status).length,
    }));
  }, [orders]);

  const segments = useMemo(() => {
    return ['Enterprise', 'SMB', 'Freelancer'].map((type) => {
      const group = customers.filter((c) => c.type === type);
      const rev = group.reduce((sum, c) => sum + c.totalSpent, 0);
      return { type, count: group.length, revenue: rev };
    });
  }, [customers]);

  const topCustomers = useMemo(() => [...customers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5), [customers]);

  const topProducts = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      (o.items ?? []).forEach((item) => {
        const cur = map.get(item.name) || { qty: 0, revenue: 0 };
        map.set(item.name, { qty: cur.qty + item.quantity, revenue: cur.revenue + item.quantity * item.unitPrice });
      });
    });
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  const handleRefreshInsights = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/assistant/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: workspaceSnapshot }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate insights');
      const generated = data.insights ?? [];
      for (const item of generated.slice(0, 2)) {
        await addInsight({ ...item, source: 'analytics' });
      }
      showToast('AI analytics insights refreshed!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh AI insights.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      'businessflow-analytics-report.csv',
      ['Period', 'Current Revenue', 'Previous Revenue', 'Active Customers', 'New Leads'],
      revenueSeries.map((r) => [r.label, r.current, r.previous, r.active, r.newLeads]),
    );
    showToast('Analytics CSV report exported.', 'success');
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">Analytics</h1>
          <p className="text-sm text-secondary-text mt-1">Deep performance metrics across revenue, cohorts, products, and AI recommendations.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setComparePeriod((p) => !p)}
            className={`flex-1 sm:flex-none h-9 px-3 rounded-lg border text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              comparePeriod ? 'bg-primary-container border-primary/40 text-primary' : 'bg-surface border-border text-secondary-text'
            }`}
          >
            Compare Period
          </button>
          <button type="button" onClick={handleExportCsv} className="flex-1 sm:flex-none h-9 px-3 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
            <Download className="w-3.5 h-3.5 shrink-0" /> CSV
          </button>
          <button type="button" onClick={() => window.print()} className="flex-1 sm:flex-none h-9 px-3 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
            <Printer className="w-3.5 h-3.5 shrink-0" /> Print PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Revenue', value: formatCurrency(workspaceSnapshot.totalRevenue), delta: '+24.1%', stroke: '#C6A66B' },
          { label: 'Avg Order Value', value: formatCurrencyExact(workspaceSnapshot.avgOrderValue), delta: '+8.4%', stroke: '#78A994' },
          { label: 'Retention Rate', value: `${customers.length ? Math.round((workspaceSnapshot.activeCustomers / customers.length) * 100) : 0}%`, delta: '+3.2%', stroke: '#78B89A' },
          { label: 'Task Velocity', value: `${workspaceSnapshot.completedTasks}/${workspaceSnapshot.completedTasks + workspaceSnapshot.openTasks}`, delta: 'On track', stroke: '#D8A85D' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex items-end justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-xs text-secondary-text truncate">{kpi.label}</p>
              <p className="kpi-value text-foreground mt-1 truncate">{kpi.value}</p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-success mt-1 whitespace-nowrap">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" /> {kpi.delta}
              </span>
            </div>
            <div className="w-16 sm:w-20 h-11 sm:h-12 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueSeries}>
                  <Line type="monotone" dataKey="current" stroke={kpi.stroke} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base text-foreground">Revenue Comparison</h2>
              <p className="text-xs text-secondary-text">Current period vs prior benchmark</p>
            </div>
            <div className="flex items-center p-1 rounded-lg bg-background border border-border w-full sm:w-auto">
              {['Daily', 'Weekly', 'Monthly'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`flex-1 sm:flex-none px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    granularity === g ? 'bg-primary-container text-primary' : 'text-secondary-text'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[220px] sm:h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-default)', borderRadius: '10px', fontSize: '12px' }}
                  formatter={(v) => formatCurrency(Number(v))}
                />
                <Line type="monotone" dataKey="current" name="Current" stroke="#C6A66B" strokeWidth={2.5} dot={{ r: 3 }} />
                {comparePeriod && <Line type="monotone" dataKey="previous" name="Previous" stroke="#78A994" strokeWidth={2} strokeDasharray="5 4" dot={false} />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground">Sales by Category</h2>
          <p className="text-xs text-secondary-text mb-3">Revenue share across product lines</p>
          <div className="h-[190px] sm:h-[210px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryBreakdown} dataKey="value" nameKey="name" innerRadius={54} outerRadius={80} paddingAngle={3} stroke="none">
                  {categoryBreakdown.map((item, i) => (
                    <Cell key={item.name} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-default)', borderRadius: '10px', fontSize: '12px' }} formatter={(v) => formatCurrency(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {categoryBreakdown.map((cat, idx) => (
              <div key={cat.name} className="flex items-center justify-between gap-2 text-xs min-w-0">
                <span className="flex items-center gap-2 text-secondary-text min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums shrink-0">{formatCurrency(cat.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground">Order Performance</h2>
          <p className="text-xs text-secondary-text mb-4">Distribution across fulfillment stages</p>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={orderStatusPerf} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" horizontal={false} />
                <XAxis type="number" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="status" stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} width={76} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-default)', borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="count" name="Orders" fill="#78A994" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground">Customer Growth</h2>
          <p className="text-xs text-secondary-text mb-4">Active accounts vs newly acquired leads</p>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueSeries} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-default)', borderRadius: '10px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="active" name="Active" stroke="#C6A66B" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="newLeads" name="New Leads" stroke="#78A994" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        {segments.map((seg) => (
          <div key={seg.type} className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-primary uppercase tracking-[0.05em] truncate">{seg.type}</p>
              <p className="font-display font-bold text-xl text-foreground tabular-nums mt-1 truncate">{seg.count} accounts</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-muted-text">Segment LTV</p>
              <p className="font-mono font-bold text-sm text-foreground tabular-nums mt-0.5">{formatCurrency(seg.revenue)}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground mb-3">Top Customers</h2>
          <div className="sm:hidden space-y-2.5">
            {topCustomers.length === 0 ? (
              <p className="py-6 text-center text-xs text-secondary-text">No customers yet.</p>
            ) : (
              topCustomers.map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-surface-muted border border-border flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{c.name}</p>
                    <p className="text-[11px] text-muted-text truncate">{c.company} · {c.type}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-primary tabular-nums shrink-0">{formatCurrency(c.totalSpent)}</span>
                </div>
              ))
            )}
          </div>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[360px]">
              <thead>
                <tr className="border-b border-border text-muted-text uppercase tracking-[0.05em] text-[10px]">
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Segment</th>
                  <th className="pb-2 text-right">LTV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topCustomers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5">
                      <p className="font-semibold text-foreground">{c.name}</p>
                      <p className="text-[11px] text-muted-text">{c.company}</p>
                    </td>
                    <td className="py-2.5 text-secondary-text">{c.type}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-primary tabular-nums">{formatCurrency(c.totalSpent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-6 bg-surface border border-border rounded-xl p-4 sm:p-5 min-w-0">
          <h2 className="font-display font-semibold text-base text-foreground mb-3">Top Performing Products</h2>
          <div className="sm:hidden space-y-2.5">
            {topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-secondary-text">No line-item sales yet.</p>
            ) : (
              topProducts.map((p) => (
                <div key={p.name} className="p-3 rounded-lg bg-surface-muted border border-border flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{p.name}</p>
                    <p className="text-[11px] text-muted-text tabular-nums">{p.qty} units sold</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-foreground tabular-nums shrink-0">{formatCurrencyExact(p.revenue)}</span>
                </div>
              ))
            )}
          </div>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[360px]">
              <thead>
                <tr className="border-b border-border text-muted-text uppercase tracking-[0.05em] text-[10px]">
                  <th className="pb-2">Product / Service</th>
                  <th className="pb-2 text-right">Units</th>
                  <th className="pb-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topProducts.length === 0 ? (
                  <tr><td colSpan={3} className="py-6 text-center text-secondary-text">No line-item sales yet.</td></tr>
                ) : (
                  topProducts.map((p) => (
                    <tr key={p.name}>
                      <td className="py-2.5 font-semibold text-foreground">{p.name}</td>
                      <td className="py-2.5 text-right font-mono text-secondary-text tabular-nums">{p.qty}</td>
                      <td className="py-2.5 text-right font-mono font-semibold text-foreground tabular-nums">{formatCurrencyExact(p.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-primary/30 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base text-foreground truncate">AI Strategic Insights</h2>
              <p className="text-xs text-secondary-text truncate">Generated from your live workspace records</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto no-print">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex-1 sm:flex-none h-9 px-3 rounded-lg bg-surface-elevated border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" /> Monthly Export
            </button>
            <button
              type="button"
              onClick={handleRefreshInsights}
              disabled={refreshing}
              className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Analyzing...' : 'Generate Fresh Insights'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.length === 0 ? (
            <p className="text-xs text-secondary-text col-span-full py-4">Click “Generate Fresh Insights” to analyze your live business metrics.</p>
          ) : (
            insights.slice(0, 6).map((ins) => (
              <div key={ins.id} className="p-4 rounded-lg bg-surface-muted border border-border space-y-1.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground break-words min-w-0">{ins.title}</p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary-container text-primary shrink-0 whitespace-nowrap">
                    {ins.impact}
                  </span>
                </div>
                <p className="text-xs text-secondary-text leading-relaxed break-words">{ins.summary}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
