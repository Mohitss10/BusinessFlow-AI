import { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (title, variant = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, variant }]);
      window.setTimeout(() => dismiss(id), 3400);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:bottom-5 sm:right-5 z-[100] flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm font-medium transition-all ${
              toast.variant === 'success'
                ? 'bg-surface-elevated border-success/40 text-foreground'
                : toast.variant === 'error'
                  ? 'bg-surface-elevated border-danger/50 text-foreground'
                  : 'bg-surface-elevated border-primary/40 text-foreground'
            }`}
          >
            {toast.variant === 'success' && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
            {toast.variant === 'error' && <AlertCircle className="w-4 h-4 text-danger shrink-0" />}
            {toast.variant === 'info' && <Info className="w-4 h-4 text-primary shrink-0" />}
            <span className="flex-1 leading-snug">{toast.title}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="text-secondary-text hover:text-foreground transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
