import { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  CreditCard,
  Download,
  Lock,
  Palette,
  Plug,
  Plus,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportToCsv, getInitials, todayIsoDate } from '../utils/format.js';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'business', label: 'Business Info', icon: Building2 },
  { id: 'team', label: 'Team & Members', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'billing', label: 'Billing & Plan', icon: CreditCard },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

const INTEGRATIONS = [
  { id: 'stripe', name: 'Stripe Billing', desc: 'Sync payment status and invoice payouts.' },
  { id: 'slack', name: 'Slack Alerts', desc: 'Deliver urgent task and order notifications.' },
  { id: 'hubspot', name: 'HubSpot CRM', desc: 'Two-way sync for qualified enterprise leads.' },
  { id: 'quickbooks', name: 'QuickBooks Online', desc: 'Export settled invoices to accounting ledgers.' },
  { id: 'zapier', name: 'Zapier Workflows', desc: 'Trigger automations on new orders or tasks.' },
];

const INVOICES = [
  { id: 'INV-2026-12', date: 'Dec 01, 2026', plan: 'Growth Plan', amount: '$79.00', status: 'Paid' },
  { id: 'INV-2026-11', date: 'Nov 01, 2026', plan: 'Growth Plan', amount: '$79.00', status: 'Paid' },
  { id: 'INV-2026-10', date: 'Oct 01, 2026', plan: 'Growth Plan', amount: '$79.00', status: 'Paid' },
];

export function SettingsPage() {
  const { user, changePassword } = useAuth();
  const {
    profile,
    team,
    theme,
    compactSidebar,
    setThemeMode,
    setCompactSidebar,
    updateUserProfile,
    addTeamMember,
    deleteTeamMember,
  } = useWorkspace();
  const { showToast } = useToast();

  const [section, setSection] = useState('profile');
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [language, setLanguage] = useState('English (US)');
  const [dateFormat, setDateFormat] = useState('MMM DD, YYYY');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'Member', department: 'Operations' });

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setRole(profile.role || '');
    setPhone(profile.phone || '');
    setBio(profile.bio || '');
    setBusinessName(profile.businessName || '');
    setIndustry(profile.industry || '');
    setWebsite(profile.website || '');
    setAddress(profile.address || '');
    setCurrency(profile.currency || 'USD');
    setTimezone(profile.timezone || 'America/Los_Angeles');
    setLanguage(profile.language || 'English (US)');
    setDateFormat(profile.dateFormat || 'MMM DD, YYYY');
  }, [profile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({ fullName, role, phone, bio });
      showToast('Profile settings saved.', 'success');
    } catch {
      showToast('Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({ businessName, industry, website, address, currency, timezone });
      showToast('Business information updated.', 'success');
    } catch {
      showToast('Could not save business details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      await addTeamMember({
        name: inviteForm.name.trim(),
        email: inviteForm.email.trim(),
        role: inviteForm.role,
        department: inviteForm.department,
        status: 'Invited',
        joinedDate: todayIsoDate(),
      });
      setInviteOpen(false);
      setInviteForm({ name: '', email: '', role: 'Member', department: 'Operations' });
      showToast('Team invitation recorded.', 'success');
    } catch {
      showToast('Could not invite team member.', 'error');
    }
  };

  const handleToggleNotif = async (key) => {
    const current = Boolean(profile?.[key]);
    try {
      await updateUserProfile({ [key]: !current });
      showToast('Notification preference updated.', 'success');
    } catch {
      showToast('Could not update notification setting.', 'error');
    }
  };

  const handleToggleIntegration = async (id) => {
    const current = profile?.connectedIntegrations ?? [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    try {
      await updateUserProfile({ connectedIntegrations: next });
      showToast(current.includes(id) ? 'Integration disconnected.' : 'Integration connected.', 'success');
    } catch {
      showToast('Could not update integration.', 'error');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    try {
      await changePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    }
  };

  const handleExportInvoices = () => {
    exportToCsv(
      'businessflow-invoices.csv',
      ['Invoice ID', 'Date', 'Plan', 'Amount', 'Status'],
      INVOICES.map((inv) => [inv.id, inv.date, inv.plan, inv.amount, inv.status]),
    );
    showToast('Invoice history exported.', 'success');
  };

  const connected = profile?.connectedIntegrations ?? ['stripe', 'slack'];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="page-title text-foreground">Settings</h1>
        <p className="text-sm text-secondary-text mt-1">Manage your profile, business defaults, team access, security, and theme preferences.</p>
      </div>

      <div className="lg:hidden">
        <select
          value={section}
          onChange={(e) => setSection(e.target.value)}
          className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm font-medium text-foreground focus:outline-none focus:border-primary"
          aria-label="Settings section"
        >
          {SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <nav className="hidden lg:flex lg:col-span-3 flex-col gap-1 bg-surface border border-border rounded-xl p-2.5 sticky top-20">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                section === id
                  ? 'bg-primary-container text-primary border border-primary/25'
                  : 'text-secondary-text hover:text-foreground hover:bg-surface-elevated border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </nav>

        <div className="lg:col-span-9 bg-surface border border-border rounded-xl p-4 sm:p-6 min-w-0">
          {section === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex items-center gap-3 sm:gap-4 pb-5 border-b border-border min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary-container text-primary flex items-center justify-center font-bold text-base sm:text-lg shrink-0">
                  {getInitials(fullName || user?.displayName || 'BF')}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-lg text-foreground truncate">{fullName || user?.displayName || 'Workspace Owner'}</h2>
                  <p className="text-xs text-secondary-text truncate">{user?.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Full Name</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Title / Role</label>
                  <input value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Email (read-only)</label>
                  <input value={user?.email || ''} disabled className="w-full h-10 px-3 rounded-lg bg-surface-muted border border-border text-sm text-muted-text" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Bio</label>
                <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-3 rounded-lg bg-background border border-border text-sm text-foreground" />
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {section === 'business' && (
            <form onSubmit={handleSaveBusiness} className="space-y-5">
              <div>
                <h2 className="font-display font-bold text-lg text-foreground">Business Information</h2>
                <p className="text-xs text-secondary-text mt-0.5">Defaults used on invoices, reports, and analytics.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Business Name</label>
                  <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Industry</label>
                  <input value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Website</label>
                  <input value={website} onChange={(e) => setWebsite(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Currency</label>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground">
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-secondary-text">Business Address</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Business Info'}
                </button>
              </div>
            </form>
          )}

          {section === 'team' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-lg text-foreground">Team & Members</h2>
                  <p className="text-xs text-secondary-text mt-0.5">Manage roles and workspace collaborators.</p>
                </div>
                <button type="button" onClick={() => setInviteOpen(true)} className="w-full sm:w-auto h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0">
                  <Plus className="w-3.5 h-3.5 shrink-0" /> Invite Member
                </button>
              </div>
              <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                {team.length === 0 ? (
                  <p className="p-8 text-center text-xs text-secondary-text">No team members yet.</p>
                ) : (
                  team.map((m) => (
                    <div key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-surface-muted/30">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(m.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{m.name}</p>
                          <p className="text-xs text-secondary-text truncate">{m.email} · {m.department || 'General'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface border border-border text-secondary-text whitespace-nowrap">{m.role}</span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${m.status === 'Active' ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container'}`}>{m.status}</span>
                        {m.role !== 'Owner' && (
                          <button type="button" onClick={() => void deleteTeamMember(m.id).then(() => showToast('Member removed.', 'info'))} className="p-1.5 text-muted-text hover:text-danger cursor-pointer ml-auto sm:ml-0" aria-label={`Remove ${m.name}`}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display font-bold text-lg text-foreground">Notifications</h2>
                <p className="text-xs text-secondary-text mt-0.5">Choose which operational events trigger alerts.</p>
              </div>
              <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                {[
                  { key: 'notifEmail', label: 'Email Digests', desc: 'Daily summary of workspace metrics.' },
                  { key: 'notifOrders', label: 'Order Alerts', desc: 'Notify on new, refunded, or failed orders.' },
                  { key: 'notifTasks', label: 'Task Reminders', desc: 'Alert on approaching due dates and mentions.' },
                  { key: 'notifWeekly', label: 'Weekly Executive Report', desc: 'Sent every Monday morning.' },
                  { key: 'notifAiInsights', label: 'AI Opportunity Alerts', desc: 'Highlight high-impact revenue and retention insights.' },
                ].map((item) => {
                  const enabled = Boolean(profile?.[item.key]);
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-4 p-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="text-xs text-secondary-text">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleNotif(item.key)}
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${enabled ? 'bg-primary' : 'bg-border-strong'}`}
                        aria-label={`Toggle ${item.label}`}
                      >
                        <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display font-bold text-lg text-foreground">Security</h2>
                <p className="text-xs text-secondary-text mt-0.5">Manage password and authentication protection.</p>
              </div>
              <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">New Password</label>
                  <input type="password" minLength={6} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Confirm Password</label>
                  <input type="password" minLength={6} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
                </div>
                <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">
                  Update Password
                </button>
              </form>
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-surface-muted border border-border">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Two-Factor Authentication</p>
                  <p className="text-xs text-secondary-text">Track workspace 2FA enforcement policy preference.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void updateUserProfile({ twoFactorEnabled: !profile?.twoFactorEnabled }).then(() => showToast('2FA preference updated.', 'success'))}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${profile?.twoFactorEnabled ? 'bg-primary' : 'bg-border-strong'}`}
                >
                  <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${profile?.twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>
          )}

          {section === 'integrations' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display font-bold text-lg text-foreground">Integrations</h2>
                <p className="text-xs text-secondary-text mt-0.5">Connect external tools to streamline billing and alerts.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {INTEGRATIONS.map((intg) => {
                  const isConnected = connected.includes(intg.id);
                  return (
                    <div key={intg.id} className="p-4 rounded-xl bg-surface-muted border border-border flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-foreground">{intg.name}</p>
                          {isConnected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-success-container text-on-success-container">
                              <Check className="w-3 h-3" /> Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-secondary-text mt-1">{intg.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleIntegration(intg.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          isConnected ? 'bg-surface border border-border text-secondary-text hover:text-danger' : 'bg-primary text-primary-foreground'
                        }`}
                      >
                        {isConnected ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'billing' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-foreground">Billing & Subscription</h2>
                  <p className="text-xs text-secondary-text mt-0.5">Manage your workspace tier and invoice exports.</p>
                </div>
                <button type="button" onClick={handleExportInvoices} className="w-full sm:w-auto h-9 px-3 rounded-lg bg-surface-elevated border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
                  <Download className="w-3.5 h-3.5 shrink-0" /> Download Invoices
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {[
                  { name: 'Starter', price: '$29/mo', desc: 'Up to 3 team seats' },
                  { name: 'Growth', price: '$79/mo', desc: 'Up to 15 seats + AI advisor' },
                  { name: 'Enterprise', price: '$199/mo', desc: 'Unlimited seats + SLA' },
                ].map((tier) => {
                  const active = (profile?.plan || 'Growth') === tier.name;
                  return (
                    <button
                      key={tier.name}
                      type="button"
                      onClick={() => void updateUserProfile({ plan: tier.name }).then(() => showToast(`Switched to ${tier.name} plan.`, 'success'))}
                      className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                        active ? 'bg-primary-container border-primary' : 'bg-surface-muted border-border hover:border-border-strong'
                      }`}
                    >
                      <p className="text-xs font-semibold text-primary">{tier.name}</p>
                      <p className="font-display font-bold text-xl text-foreground tabular-nums mt-1">{tier.price}</p>
                      <p className="text-xs text-secondary-text mt-1">{tier.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="sm:hidden space-y-2.5">
                {INVOICES.map((inv) => (
                  <div key={inv.id} className="p-3.5 rounded-lg bg-surface-muted border border-border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-primary">{inv.id}</p>
                      <p className="text-[11px] text-secondary-text mt-0.5">{inv.plan} · {inv.date}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums shrink-0">{inv.amount}</span>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto border border-border rounded-xl">
                <table className="w-full text-left text-xs min-w-[440px]">
                  <thead className="bg-surface-muted border-b border-border text-muted-text uppercase tracking-[0.05em] text-[10px]">
                    <tr>
                      <th className="py-2.5 pl-4">Invoice</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Plan</th>
                      <th className="py-2.5 pr-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {INVOICES.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-3 pl-4 font-mono text-primary font-semibold whitespace-nowrap">{inv.id}</td>
                        <td className="py-3 px-3 text-secondary-text whitespace-nowrap">{inv.date}</td>
                        <td className="py-3 px-3 text-foreground whitespace-nowrap">{inv.plan}</td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">{inv.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'appearance' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display font-bold text-lg text-foreground">Appearance</h2>
                <p className="text-xs text-secondary-text mt-0.5">Switch between Midnight Emerald dark, Warm Alabaster light, or system preference.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  { id: 'dark', label: 'Midnight Emerald', desc: 'Deep emerald dark canvas' },
                  { id: 'light', label: 'Warm Alabaster', desc: 'Crisp high-contrast light mode' },
                  { id: 'system', label: 'System Default', desc: 'Follow OS preference' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void setThemeMode(opt.id)}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                      theme === opt.id ? 'bg-primary-container border-primary' : 'bg-surface-muted border-border hover:border-border-strong'
                    }`}
                  >
                    <p className="text-sm font-semibold text-foreground">{opt.label}</p>
                    <p className="text-xs text-secondary-text mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-surface-muted border border-border">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Compact Sidebar</p>
                  <p className="text-xs text-secondary-text">Collapse desktop navigation to icons for wider charts and tables.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void setCompactSidebar(!compactSidebar)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${compactSidebar ? 'bg-primary' : 'bg-border-strong'}`}
                >
                  <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${compactSidebar ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Language</label>
                  <select value={language} onChange={(e) => { setLanguage(e.target.value); void updateUserProfile({ language: e.target.value }); }} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground">
                    <option>English (US)</option>
                    <option>English (UK)</option>
                    <option>Deutsch</option>
                    <option>Français</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary-text">Date Format</label>
                  <select value={dateFormat} onChange={(e) => { setDateFormat(e.target.value); void updateUserProfile({ dateFormat: e.target.value }); }} className="w-full h-10 px-3 rounded-lg bg-background border border-border text-sm text-foreground">
                    <option>MMM DD, YYYY</option>
                    <option>DD/MM/YYYY</option>
                    <option>YYYY-MM-DD</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {inviteOpen && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-3 sm:p-4" onClick={() => setInviteOpen(false)}>
          <form onSubmit={handleInvite} onClick={(e) => e.stopPropagation()} className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-surface-elevated border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-base text-foreground">Invite Team Member</h3>
              <button type="button" onClick={() => setInviteOpen(false)} className="text-secondary-text hover:text-foreground cursor-pointer p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Name *</label>
              <input required value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-secondary-text">Email *</label>
              <input required type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-sm text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Role</label>
                <select value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground">
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                  <option value="Member">Member</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary-text">Department</label>
                <input value={inviteForm.department} onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-background border border-border text-xs text-foreground" />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setInviteOpen(false)} className="h-10 sm:h-9 px-4 rounded-lg bg-surface border border-border text-xs font-semibold text-foreground cursor-pointer">Cancel</button>
              <button type="submit" className="h-10 sm:h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">Send Invite</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
