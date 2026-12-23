import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Grid3x3,
  List,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportToCsv, formatCurrency, formatCurrencyExact, todayIsoDate } from '../utils/format.js';

export function OrdersPage() {
  const { orders, customers, addOrder, updateOrder, deleteOrder } = useWorkspace();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [viewMode, setViewMode] = useState('list');
  const [activeOrder, setActiveOrder] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [category, setCategory] = useState('Software');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [items, setItems] = useState([{ name: 'BusinessFlow Pro Annual Seat', quantity: 1, unitPrice: 1200 }]);

  const subtotal = items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  const tax = Math.round((subtotal - discount) * (taxRate / 100) * 100) / 100;
  const computedTotal = Math.max(0, subtotal - discount + tax + shipping);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.fulfillmentStatus !== statusFilter) return false;
      if (paymentFilter !== 'All' && o.paymentStatus !== paymentFilter) return false;
      if (q && !`${o.orderNumber} ${o.customerName} ${o.category ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, query, statusFilter, paymentFilter]);

  const kpis = useMemo(() => {
    const revenue = orders.filter((o) => o.fulfillmentStatus !== 'Cancelled').reduce((sum, o) => sum + o.total, 0);
    const processing = orders.filter((o) => o.fulfillmentStatus === 'Processing' || o.fulfillmentStatus === 'Pending').length;
    const delivered = orders.filter((o) => o.fulfillmentStatus === 'Delivered').length;
    return { total: orders.length, revenue, processing, delivered };
  }, [orders]);

  const handleAddItem = () => {
    if (items.length >= 20) return;
    setItems((prev) => [...prev, { name: '', quantity: 1, unitPrice: 0 }]);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextNum = `ORD-${Math.floor(8500 + Math.random() * 1400)}`;
      await addOrder({
        orderNumber: nextNum,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        category,
        items: items.filter((i) => i.name.trim()),
        subtotal,
        discount,
        tax,
        shipping,
        total: computedTotal,
        paymentStatus,
        fulfillmentStatus: 'Processing',
        shippingAddress: shippingAddress.trim(),
        orderDate: todayIsoDate(),
        notes: notes.trim(),
      });
      setCreateOpen(false);
      setCustomerName('');
      setCustomerEmail('');
      setShippingAddress('');
      setNotes('');
      setDiscount(0);
      setTaxRate(0);
      setShipping(0);
      setItems([{ name: 'BusinessFlow Pro Annual Seat', quantity: 1, unitPrice: 1200 }]);
      showToast(`Order #${nextNum} created!`, 'success');
    } catch {
      showToast('Failed to create order.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (order, nextStatus) => {
    try {
      await updateOrder(order.id, { fulfillmentStatus: nextStatus });
      if (activeOrder?.id === order.id) setActiveOrder({ ...order, fulfillmentStatus: nextStatus });
      showToast(`Order #${order.orderNumber} updated to ${nextStatus}.`, 'success');
    } catch {
      showToast('Cancelled orders cannot change fulfillment status.', 'error');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      await updateOrder(cancelTarget.id, { fulfillmentStatus: 'Cancelled', paymentStatus: 'Refunded' });
      if (activeOrder?.id === cancelTarget.id) {
        setActiveOrder({ ...cancelTarget, fulfillmentStatus: 'Cancelled', paymentStatus: 'Refunded' });
      }
      showToast(`Order #${cancelTarget.orderNumber} cancelled.`, 'info');
    } catch {
      showToast('Could not cancel order.', 'error');
    } finally {
      setCancelTarget(null);
    }
  };

  const handleDeleteOrder = async (order) => {
    try {
      await deleteOrder(order.id);
      if (activeOrder?.id === order.id) setActiveOrder(null);
      showToast(`Order #${order.orderNumber} removed.`, 'success');
    } catch {
      showToast('Could not remove order.', 'error');
    }
  };

  const handleExport = () => {
    exportToCsv(
      'businessflow-orders.csv',
      ['Order #', 'Customer', 'Email', 'Category', 'Order Date', 'Payment', 'Fulfillment', 'Total'],
      filtered.map((o) => [o.orderNumber, o.customerName, o.customerEmail, o.category, o.orderDate, o.paymentStatus, o.fulfillmentStatus, o.total]),
    );
    showToast(`Exported ${filtered.length} orders.`, 'success');
  };

  const activeFilters = (statusFilter !== 'All' ? 1 : 0) + (paymentFilter !== 'All' ? 1 : 0) + (query.trim() ? 1 : 0);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">Orders</h1>
          <p className="text-sm text-secondary-text mt-1">Track billing, fulfillment milestones, and live invoice totals.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground hover:border-border-strong transition inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Create Order
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Orders', value: kpis.total, icon: ShoppingBag, accent: 'bg-primary-container text-primary' },
          { label: 'Gross Revenue', value: formatCurrency(kpis.revenue), icon: DollarSign, accent: 'bg-success-container text-success' },
          { label: 'Pending / Processing', value: kpis.processing, icon: Clock, accent: 'bg-warning-container text-warning' },
          { label: 'Delivered', value: kpis.delivered, icon: CheckCircle2, accent: 'bg-secondary-container text-secondary' },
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
              placeholder="Search order #, customer, category..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-muted-text focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="All">All Fulfillment</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="All">All Payments</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Refunded">Refunded</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
          {activeFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('All');
                setPaymentFilter('All');
              }}
              className="text-xs font-medium text-primary hover:underline px-1 sm:px-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
            >
              Clear filters ({activeFilters})
            </button>
          )}
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-2">
          <span className="lg:hidden text-xs text-muted-text tabular-nums">{filtered.length} orders</span>
          <div className="flex items-center p-1 rounded-lg bg-background border border-border shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition cursor-pointer ${viewMode === 'list' ? 'bg-surface-elevated text-primary' : 'text-muted-text hover:text-foreground'}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition cursor-pointer ${viewMode === 'grid' ? 'bg-surface-elevated text-primary' : 'text-muted-text hover:text-foreground'}`}
              aria-label="Grid view"
            >
              <Grid3x3 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'list' ? (
        <>
          <div className="md:hidden space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-surface border border-border rounded-xl p-10 text-center text-sm text-secondary-text">
                No matching orders found.
              </div>
            ) : (
              filtered.map((o) => (
                <div
                  key={o.id}
                  onClick={() => setActiveOrder(o)}
                  className="bg-surface border border-border rounded-xl p-4 space-y-3 cursor-pointer hover:border-border-strong transition min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-primary">#{o.orderNumber}</span>
                    <span className="text-[11px] text-muted-text tabular-nums">{o.orderDate}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{o.customerName}</p>
                    <p className="text-xs text-secondary-text truncate">{o.customerEmail || o.category || 'Software'}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                          o.paymentStatus === 'Paid'
                            ? 'bg-success-container text-on-success-container'
                            : o.paymentStatus === 'Failed'
                              ? 'bg-danger-container text-on-danger-container'
                              : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                          o.fulfillmentStatus === 'Delivered'
                            ? 'bg-success-container text-on-success-container'
                            : o.fulfillmentStatus === 'Cancelled'
                              ? 'bg-danger-container text-on-danger-container'
                              : o.fulfillmentStatus === 'Shipped'
                                ? 'bg-info-container text-on-info-container'
                                : 'bg-surface-muted text-secondary-text border border-border'
                        }`}
                      >
                        {o.fulfillmentStatus}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold text-foreground tabular-nums shrink-0">
                      {formatCurrencyExact(o.total)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block bg-surface border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[740px]">
              <thead>
                <tr className="border-b border-border bg-surface-muted/50 text-[11px] uppercase tracking-[0.06em] text-muted-text">
                  <th className="py-3 pl-5 font-semibold">Order ID</th>
                  <th className="py-3 px-3 font-semibold">Customer</th>
                  <th className="py-3 px-3 font-semibold">Category</th>
                  <th className="py-3 px-3 font-semibold">Payment</th>
                  <th className="py-3 px-3 font-semibold">Fulfillment</th>
                  <th className="py-3 px-3 font-semibold text-right">Total</th>
                  <th className="py-3 pr-5 pl-3 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-secondary-text">
                      No matching orders found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => setActiveOrder(o)}
                      className="hover:bg-surface-muted/60 transition cursor-pointer"
                    >
                      <td className="py-3.5 pl-5 font-mono text-xs font-semibold text-primary">#{o.orderNumber}</td>
                      <td className="py-3.5 px-3">
                        <p className="text-xs font-semibold text-foreground">{o.customerName}</p>
                        <p className="text-[11px] text-muted-text">{o.customerEmail || '—'}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-secondary-text">{o.category || 'Software'}</td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            o.paymentStatus === 'Paid'
                              ? 'bg-success-container text-on-success-container'
                              : o.paymentStatus === 'Failed'
                                ? 'bg-danger-container text-on-danger-container'
                                : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            o.fulfillmentStatus === 'Delivered'
                              ? 'bg-success-container text-on-success-container'
                              : o.fulfillmentStatus === 'Cancelled'
                                ? 'bg-danger-container text-on-danger-container'
                                : o.fulfillmentStatus === 'Shipped'
                                  ? 'bg-info-container text-on-info-container'
                                  : 'bg-surface-muted text-secondary-text border border-border'
                          }`}
                        >
                          {o.fulfillmentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatCurrencyExact(o.total)}
                      </td>
                      <td className="py-3.5 pr-5 pl-3 text-right text-xs text-muted-text tabular-nums">{o.orderDate}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.length === 0 ? (
            <div className="sm:col-span-2 xl:col-span-3 bg-surface border border-border rounded-xl p-10 text-center text-sm text-secondary-text">
              No matching orders found.
            </div>
          ) : (
            filtered.map((o) => (
              <div
                key={o.id}
                onClick={() => setActiveOrder(o)}
                className="bg-surface border border-border rounded-xl p-4 sm:p-5 hover:border-border-strong transition cursor-pointer space-y-3 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-primary">#{o.orderNumber}</span>
                  <span className="text-[11px] text-muted-text tabular-nums shrink-0">{o.orderDate}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-display font-semibold text-sm text-foreground truncate">{o.customerName}</p>
                  <p className="text-xs text-secondary-text truncate">{o.category || 'Software'} · {o.items?.length ?? 1} item(s)</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-border text-secondary-text whitespace-nowrap">
                    {o.fulfillmentStatus}
                  </span>
                  <span className="font-mono font-bold text-sm text-foreground tabular-nums shrink-0">{formatCurrencyExact(o.total)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeOrder && (
        <div className="fixed inset-0 z-[70] bg-black/55 flex justify-end" onClick={() => setActiveOrder(null)}>
          <div
            className="w-full sm:max-w-md bg-surface-elevated border-l border-border h-dvh overflow-y-auto p-4 sm:p-6 pb-8 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-primary">#{activeOrder.orderNumber}</p>
                <h2 className="font-display font-bold text-lg text-foreground mt-0.5">{activeOrder.customerName}</h2>
                <p className="text-xs text-secondary-text">{activeOrder.orderDate}</p>
              </div>
              <button type="button" onClick={() => setActiveOrder(null)} className="text-secondary-text hover:text-foreground cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeOrder.fulfillmentStatus !== 'Cancelled' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">
                  Update Fulfillment Status
                </label>
                <select
                  value={activeOrder.fulfillmentStatus}
                  onChange={(e) => void handleStatusChange(activeOrder, e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border text-xs text-foreground focus:outline-none focus:border-primary"
                >
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                </select>
              </div>
            )}

            <div className="p-4 rounded-lg bg-surface border border-border space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Line Items</p>
              {(activeOrder.items?.length ? activeOrder.items : [{ name: activeOrder.category || 'Workspace Order', quantity: 1, unitPrice: activeOrder.total }]).map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="text-foreground font-medium">{item.name}</p>
                    <p className="text-muted-text tabular-nums">Qty {item.quantity} × {formatCurrencyExact(item.unitPrice)}</p>
                  </div>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatCurrencyExact(item.quantity * item.unitPrice)}
                  </span>
                </div>
              ))}
              <div className="pt-2.5 border-t border-border flex items-center justify-between text-sm font-bold">
                <span className="text-foreground">Total</span>
                <span className="font-mono text-primary tabular-nums">{formatCurrencyExact(activeOrder.total)}</span>
              </div>
            </div>

            {activeOrder.shippingAddress && (
              <div className="p-4 rounded-lg bg-surface border border-border space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Shipping Address</p>
                <p className="text-xs text-secondary-text">{activeOrder.shippingAddress}</p>
              </div>
            )}

            {activeOrder.notes && (
              <div className="p-4 rounded-lg bg-surface border border-border space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Order Notes</p>
                <p className="text-xs text-secondary-text leading-relaxed">{activeOrder.notes}</p>
              </div>
            )}

            <div className="mt-auto pt-4 border-t border-border flex items-center gap-2">
              {activeOrder.fulfillmentStatus !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => setCancelTarget(activeOrder)}
                  className="flex-1 h-10 rounded-lg bg-danger-container text-on-danger-container text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  Cancel Order
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDeleteOrder(activeOrder)}
                className="h-10 px-4 rounded-lg bg-surface border border-border text-xs font-semibold text-secondary-text hover:text-danger cursor-pointer inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-surface-elevated border border-border rounded-xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-foreground">Create Order</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-secondary-text hover:text-foreground cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Customer Name *</label>
                <input
                  list="customers-datalist"
                  required
                  value={customerName}
                  onChange={(e) => {
                    const name = e.target.value;
                    setCustomerName(name);
                    const match = customers.find((c) => c.name === name);
                    if (match) setCustomerEmail(match.email);
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
                <datalist id="customers-datalist">
                  {customers.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Customer Email</label>
                <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary">
                  <option value="Software">Software</option>
                  <option value="Enterprise">Enterprise</option>
                  <option value="Consulting">Consulting</option>
                  <option value="Hardware">Hardware</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Payment Status</label>
                <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary">
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Line Items</label>
                <button type="button" onClick={handleAddItem} className="text-xs font-semibold text-primary hover:underline cursor-pointer">
                  + Add Item
                </button>
              </div>
              <div className="space-y-2.5 sm:space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 sm:p-0 rounded-lg bg-surface sm:bg-transparent border border-border sm:border-0"
                  >
                    <input
                      required
                      placeholder="Item name"
                      value={item.name}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, name: e.target.value };
                        setItems(next);
                      }}
                      className="col-span-10 sm:col-span-6 h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                      className="col-span-2 sm:col-span-1 sm:order-4 text-muted-text hover:text-danger flex justify-center items-center h-9 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <div className="col-span-5 sm:col-span-2 sm:order-2 flex flex-col gap-0.5">
                      <span className="sm:hidden text-[10px] text-muted-text">Qty</span>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...item, quantity: Number(e.target.value) };
                          setItems(next);
                        }}
                        className="w-full h-9 px-2.5 sm:px-2 rounded-lg bg-background border border-border text-xs text-foreground tabular-nums"
                      />
                    </div>
                    <div className="col-span-7 sm:col-span-3 sm:order-3 flex flex-col gap-0.5">
                      <span className="sm:hidden text-[10px] text-muted-text">Unit Price ($)</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...item, unitPrice: Number(e.target.value) };
                          setItems(next);
                        }}
                        className="w-full h-9 px-2.5 sm:px-2 rounded-lg bg-background border border-border text-xs text-foreground tabular-nums"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Discount ($)</label>
                <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground tabular-nums" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Tax (%)</label>
                <input type="number" min={0} max={50} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground tabular-nums" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Shipping ($)</label>
                <input type="number" min={0} value={shipping} onChange={(e) => setShipping(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground tabular-nums" />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-surface border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-secondary-text tabular-nums">
                Subtotal {formatCurrencyExact(subtotal)} · Tax {formatCurrencyExact(tax)} · Shipping {formatCurrencyExact(shipping)}
              </span>
              <span className="font-mono font-bold text-base text-primary tabular-nums shrink-0">{formatCurrencyExact(computedTotal)}</span>
            </div>

            <input
              placeholder="Shipping address (optional)"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground"
            />

            <textarea
              rows={2}
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 rounded-lg bg-background border border-border text-sm text-foreground"
            />

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-10 sm:h-9 px-4 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="h-10 sm:h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer">
                {saving ? 'Creating...' : 'Create Order'}
              </button>
            </div>
          </form>
        </div>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-[90] bg-black/65 flex items-center justify-center p-4" onClick={() => setCancelTarget(null)}>
          <div className="w-full max-w-sm bg-surface-elevated border border-border rounded-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-base text-foreground">Cancel order #{cancelTarget.orderNumber}?</h3>
            <p className="text-xs text-secondary-text leading-relaxed">
              This marks the order as Cancelled and Refunded. Cancelled orders are locked from further status transitions.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">
                Keep Order
              </button>
              <button type="button" onClick={handleConfirmCancel} className="h-9 px-3.5 rounded-lg bg-danger text-white text-xs font-semibold hover:opacity-90 cursor-pointer">
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
