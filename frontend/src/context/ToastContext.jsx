import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext({
  showToast: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
});

export const emitToast = (type, message) => {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent('fixmycity:toast', { detail: { type, message } }));
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type, message) => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type: type || 'info', message }]);
      setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  useEffect(() => {
    const handler = (e) => {
      const { type, message } = e.detail || {};
      showToast(type, message);
    };
    window.addEventListener('fixmycity:toast', handler);
    return () => window.removeEventListener('fixmycity:toast', handler);
  }, [showToast]);

  const success = useCallback((msg) => showToast('success', msg), [showToast]);
  const error = useCallback((msg) => showToast('error', msg), [showToast]);
  const info = useCallback((msg) => showToast('info', msg), [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => {
          const isErr = t.type === 'error';
          const isOk = t.type === 'success';
          const styles = isErr
            ? 'bg-red-50 dark:bg-red-950/95 border-red-300 dark:border-red-700 text-red-900 dark:text-red-100'
            : isOk
              ? 'bg-emerald-50 dark:bg-emerald-950/95 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
              : 'bg-[#FAF6F0] dark:bg-slate-900 border-[#D8CCB9] dark:border-slate-700 text-[#2B211B] dark:text-slate-100';
          const Icon = isErr ? AlertCircle : isOk ? CheckCircle2 : Info;

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg flex items-start gap-2.5 text-xs font-semibold ${styles}`}
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex-1 leading-relaxed">{t.message}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="p-0.5 rounded opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
