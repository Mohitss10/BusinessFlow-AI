import { ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo.jsx';

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-dvh bg-background text-foreground grid lg:grid-cols-12 w-full overflow-x-clip">
      <div className="hidden lg:flex lg:col-span-6 relative bg-sidebar border-r border-border flex-col justify-between p-10 xl:p-12 overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            background:
              'radial-gradient(600px circle at 20% 25%, rgba(198,166,107,0.16), transparent 60%), radial-gradient(500px circle at 85% 80%, rgba(120,169,148,0.16), transparent 60%)',
          }}
        />
        <div className="relative z-10">
          <BrandLogo />
        </div>

        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <h1 className="font-display font-bold text-[clamp(1.75rem,2.8vw,2.5rem)] leading-tight text-foreground tracking-tight">
              Clarity across revenue, customers, and daily execution.
            </h1>
            <p className="text-secondary-text text-sm xl:text-base leading-relaxed">
              Manage your CRM pipeline, orders, team Kanban boards, and executive analytics in one Midnight Emerald workspace powered by real-time AI insights.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 xl:gap-3">
            <div className="p-3.5 xl:p-4 rounded-xl bg-surface/90 border border-border min-w-0">
              <TrendingUp className="w-4 h-4 text-primary mb-2" />
              <p className="font-display font-bold text-base xl:text-lg text-foreground tabular-nums truncate">+28.4%</p>
              <p className="text-xs text-secondary-text mt-0.5 leading-snug">Avg. YoY growth</p>
            </div>
            <div className="p-3.5 xl:p-4 rounded-xl bg-surface/90 border border-border min-w-0">
              <Sparkles className="w-4 h-4 text-secondary mb-2" />
              <p className="font-display font-bold text-base xl:text-lg text-foreground tabular-nums truncate">Live AI</p>
              <p className="text-xs text-secondary-text mt-0.5 leading-snug">Executive advisor</p>
            </div>
            <div className="p-3.5 xl:p-4 rounded-xl bg-surface/90 border border-border min-w-0">
              <ShieldCheck className="w-4 h-4 text-success mb-2" />
              <p className="font-display font-bold text-base xl:text-lg text-foreground tabular-nums truncate">Isolated</p>
              <p className="text-xs text-secondary-text mt-0.5 leading-snug">Private data rules</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-muted-text">
          © {new Date().getFullYear()} BusinessFlow AI. All workspace records remain private to your account.
        </p>
      </div>

      <div className="lg:col-span-6 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="w-full max-w-md space-y-5 sm:space-y-6">
          <div className="lg:hidden mb-2 sm:mb-4">
            <BrandLogo />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display font-bold text-[clamp(1.375rem,3vw,1.625rem)] text-foreground tracking-tight">{title}</h2>
            <p className="text-sm text-secondary-text">{subtitle}</p>
          </div>
          <div className="bg-surface border border-border rounded-xl p-5 sm:p-7 shadow-xl">{children}</div>
          <p className="lg:hidden text-center text-[11px] text-muted-text pt-2">
            © {new Date().getFullYear()} BusinessFlow AI. All workspace records remain private to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
