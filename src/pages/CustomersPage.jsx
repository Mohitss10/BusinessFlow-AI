import { useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Grid3x3,
  List,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportToCsv, formatCurrency, getInitials, todayIsoDate } from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  company: '',
  email: '',
  phone: '',
  type: 'SMB',
  status: 'Active',
  totalSpent: 0,
  ordersCount: 0,
  location: '',
  notes: '',
};

export function CustomersPage() {
  const { customers, addCustomer, updateCustomer, deleteCustomer } = useWorkspace();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [viewMode, setViewMode] = useState('list');
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeCustomer, setActiveCustomer] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      if (q && !`${c.name} ${c.company} ${c.email} ${c.location ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [customers, query, statusFilter, typeFilter]);

  const kpis = useMemo(() => {
    const active = customers.filter((c) => c.status === 'Active').length;
    const leads = customers.filter((c) => c.status === 'Lead').length;
    const totalLtv = customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0);
    return { total: customers.length, active, leads, totalLtv };
  }, [customers]);

  const openCreate = () => {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      company: customer.company,
      email: customer.email,
      phone: customer.phone || '',
      type: customer.type,
      status: customer.status,
      totalSpent: customer.totalSpent,
      ordersCount: customer.ordersCount,
      location: customer.location || '',
      notes: customer.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        totalSpent: Number(form.totalSpent) || 0,
        ordersCount: Number(form.ordersCount) || 0,
        lastContact: todayIsoDate(),
      };
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
        if (activeCustomer?.id === editingCustomer.id) {
          setActiveCustomer({ ...activeCustomer, ...payload });
        }
        showToast('Customer updated.', 'success');
      } else {
        await addCustomer(payload);
        showToast('Customer added to CRM.', 'success');
      }
      setModalOpen(false);
    } catch {
      showToast('Failed to save customer record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteCustomer(confirmDelete.id);
      if (activeCustomer?.id === confirmDelete.id) setActiveCustomer(null);
      setSelectedIds((prev) => prev.filter((id) => id !== confirmDelete.id));
      showToast('Customer removed.', 'success');
    } catch {
      showToast('Failed to delete customer.', 'error');
    } finally {
      setConfirmDelete(null);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExport = () => {
    exportToCsv(
      'businessflow-customers.csv',
      ['Name', 'Company', 'Email', 'Phone', 'Segment', 'Status', 'Orders', 'Total Spent', 'Location'],
      filtered.map((c) => [c.name, c.company, c.email, c.phone, c.type, c.status, c.ordersCount, c.totalSpent, c.location]),
    );
    showToast(`Exported ${filtered.length} customers.`, 'success');
  };

  const statusBadge = (status) =>
    status === 'Active'
      ? 'bg-success-container text-on-success-container'
      : status === 'Lead'
        ? 'bg-primary-container text-primary'
        : 'bg-surface-muted text-secondary-text border border-border';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">Customers</h1>
          <p className="text-sm text-secondary-text mt-1">Manage accounts, segments, lifetime spend, and outreach history.</p>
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
            onClick={openCreate}
            className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Add Customer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Customers', value: kpis.total, icon: Users, accent: 'bg-primary-container text-primary' },
          { label: 'Active Accounts', value: kpis.active, icon: UserCheck, accent: 'bg-success-container text-success' },
          { label: 'Qualified Leads', value: kpis.leads, icon: UserPlus, accent: 'bg-secondary-container text-secondary' },
          { label: 'Lifetime Value', value: formatCurrency(kpis.totalLtv), icon: TrendingUp, accent: 'bg-warning-container text-warning' },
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
              placeholder="Search name, company, email..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-muted-text focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Lead">Lead</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="All">All Segments</option>
              <option value="Enterprise">Enterprise</option>
              <option value="SMB">SMB</option>
              <option value="Freelancer">Freelancer</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 justify-between lg:justify-end">
          {selectedIds.length > 0 ? (
            <span className="text-xs font-medium text-primary px-2.5 py-1 rounded-md bg-primary-container tabular-nums whitespace-nowrap">
              {selectedIds.length} selected
            </span>
          ) : (
            <span className="lg:hidden text-xs text-muted-text tabular-nums">{filtered.length} customers</span>
          )}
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
                No matching customers found.
              </div>
            ) : (
              filtered.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setActiveCustomer(c)}
                  className="bg-surface border border-border rounded-xl p-4 space-y-3 cursor-pointer hover:border-border-strong transition min-w-0"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelect(c.id)}
                        className="rounded border-border accent-primary cursor-pointer shrink-0"
                        aria-label={`Select ${c.name}`}
                      />
                      <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-xs font-bold shrink-0">
                        {getInitials(c.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate">{c.name}</p>
                        <p className="text-xs text-secondary-text truncate">{c.company}</p>
                      </div>
                    </div>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 whitespace-nowrap ${statusBadge(c.status)}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-secondary-text truncate">{c.email}</p>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
                    <div className="flex items-center gap-2 text-xs text-muted-text min-w-0">
                      <span className="truncate">{c.type}</span>
                      <span>·</span>
                      <span className="tabular-nums shrink-0">{c.ordersCount} orders</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <span className="font-mono text-xs font-bold text-primary tabular-nums">{formatCurrency(c.totalSpent)}</span>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-md text-secondary-text hover:text-primary hover:bg-surface-elevated transition cursor-pointer"
                        aria-label={`Edit ${c.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(c)}
                        className="p-1.5 rounded-md text-secondary-text hover:text-danger hover:bg-danger-container/50 transition cursor-pointer"
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                  <th className="py-3 pl-4 w-10">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selectedIds.length === filtered.length}
                      onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((c) => c.id) : [])}
                      className="rounded border-border accent-primary cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 font-semibold">Customer</th>
                  <th className="py-3 px-3 font-semibold">Segment</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold text-right">Orders</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Spent</th>
                  <th className="py-3 pr-4 pl-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-secondary-text">
                      No matching customers found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setActiveCustomer(c)}
                      className="hover:bg-surface-muted/60 transition cursor-pointer"
                    >
                      <td className="py-3.5 pl-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={() => toggleSelect(c.id)}
                          className="rounded border-border accent-primary cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(c.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{c.name}</p>
                            <p className="text-xs text-secondary-text truncate">{c.company} · {c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-secondary-text">{c.type}</td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadge(c.status)}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-foreground tabular-nums">{c.ordersCount}</td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatCurrency(c.totalSpent)}
                      </td>
                      <td className="py-3.5 pr-4 pl-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-1.5 rounded-md text-secondary-text hover:text-primary hover:bg-surface-elevated transition cursor-pointer"
                            aria-label={`Edit ${c.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(c)}
                            className="p-1.5 rounded-md text-secondary-text hover:text-danger hover:bg-danger-container/50 transition cursor-pointer"
                            aria-label={`Delete ${c.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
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
            <div className="sm:col-span-2 xl:col-span-3 bg-surface border border-border rounded-xl p-12 text-center text-sm text-secondary-text">
              No matching customers found.
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveCustomer(c)}
                className="bg-surface border border-border rounded-xl p-5 hover:border-border-strong transition cursor-pointer flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-xs font-bold shrink-0">
                      {getInitials(c.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-sm text-foreground truncate">{c.name}</p>
                      <p className="text-xs text-secondary-text truncate">{c.company}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusBadge(c.status)}`}>
                    {c.status}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs text-secondary-text min-w-0">
                  <p className="flex items-center gap-2 truncate"><Mail className="w-3.5 h-3.5 text-muted-text shrink-0" /><span className="truncate">{c.email}</span></p>
                  {c.location && <p className="flex items-center gap-2 truncate"><MapPin className="w-3.5 h-3.5 text-muted-text shrink-0" /><span className="truncate">{c.location}</span></p>}
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border text-xs">
                  <span className="text-muted-text truncate">{c.type} · {c.ordersCount} orders</span>
                  <span className="font-mono font-bold text-primary tabular-nums shrink-0">{formatCurrency(c.totalSpent)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeCustomer && (
        <div className="fixed inset-0 z-[70] bg-black/55 flex justify-end" onClick={() => setActiveCustomer(null)}>
          <div
            className="w-full sm:max-w-md bg-surface-elevated border-l border-border h-dvh overflow-y-auto p-4 sm:p-6 pb-8 flex flex-col gap-5 sm:gap-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center font-bold text-base shrink-0">
                  {getInitials(activeCustomer.name)}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-lg text-foreground truncate">{activeCustomer.name}</h2>
                  <p className="text-xs text-secondary-text truncate">{activeCustomer.company}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCustomer(null)}
                className="p-1.5 rounded-lg text-secondary-text hover:text-foreground hover:bg-surface cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadge(activeCustomer.status)}`}>
                {activeCustomer.status}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface border border-border text-secondary-text">
                {activeCustomer.type}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-surface border border-border">
                <p className="text-[11px] text-muted-text uppercase tracking-[0.05em]">Total Spent</p>
                <p className="font-display font-bold text-lg text-primary tabular-nums mt-1">
                  {formatCurrency(activeCustomer.totalSpent)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-surface border border-border">
                <p className="text-[11px] text-muted-text uppercase tracking-[0.05em]">Orders</p>
                <p className="font-display font-bold text-lg text-foreground tabular-nums mt-1">
                  {activeCustomer.ordersCount}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-secondary-text">
                <Mail className="w-4 h-4 text-muted-text shrink-0" />
                <span className="truncate text-foreground">{activeCustomer.email}</span>
              </div>
              {activeCustomer.phone && (
                <div className="flex items-center gap-3 text-secondary-text">
                  <Phone className="w-4 h-4 text-muted-text shrink-0" />
                  <span className="tabular-nums text-foreground">{activeCustomer.phone}</span>
                </div>
              )}
              <div className="flex items-center gap-3 text-secondary-text">
                <Building2 className="w-4 h-4 text-muted-text shrink-0" />
                <span className="text-foreground">{activeCustomer.company}</span>
              </div>
              {activeCustomer.location && (
                <div className="flex items-center gap-3 text-secondary-text">
                  <MapPin className="w-4 h-4 text-muted-text shrink-0" />
                  <span className="text-foreground">{activeCustomer.location}</span>
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-surface border border-border space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-text">Account Notes</p>
              <p className="text-xs text-secondary-text leading-relaxed">
                {activeCustomer.notes || 'No notes recorded yet for this account.'}
              </p>
            </div>

            <div className="mt-auto flex items-center gap-2 pt-4 border-t border-border">
              <button
                type="button"
                onClick={() => openEdit(activeCustomer)}
                className="flex-1 h-10 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Edit Customer
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(activeCustomer)}
                className="h-10 px-4 rounded-lg bg-danger-container text-on-danger-container text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-elevated border border-border rounded-xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-foreground">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-secondary-text hover:text-foreground cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Full Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Company *</label>
                <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Email *</label>
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Segment</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary">
                  <option value="Enterprise">Enterprise</option>
                  <option value="SMB">SMB</option>
                  <option value="Freelancer">Freelancer</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary">
                  <option value="Active">Active</option>
                  <option value="Lead">Lead</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Orders Count</label>
                <input type="number" min={0} value={form.ordersCount} onChange={(e) => setForm({ ...form, ordersCount: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground tabular-nums focus:outline-none focus:border-primary" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Total Spent ($)</label>
                <input type="number" min={0} step="0.01" value={form.totalSpent} onChange={(e) => setForm({ ...form, totalSpent: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground tabular-nums focus:outline-none focus:border-primary" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Location</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, Country" className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Notes</label>
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full p-3 rounded-lg bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary" />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="h-10 sm:h-9 px-4 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="h-10 sm:h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer">
                {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[90] bg-black/65 flex items-center justify-center p-4" onClick={() => setConfirmDelete(null)}>
          <div className="w-full max-w-sm bg-surface-elevated border border-border rounded-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-base text-foreground">Delete customer?</h3>
            <p className="text-xs text-secondary-text leading-relaxed">
              This will permanently remove <span className="font-semibold text-foreground">{confirmDelete.name}</span> from your workspace CRM.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="h-9 px-3.5 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleDelete} className="h-9 px-3.5 rounded-lg bg-danger text-white text-xs font-semibold hover:opacity-90 cursor-pointer">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
