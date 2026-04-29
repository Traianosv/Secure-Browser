import React, { useState, useEffect } from 'react';

type ToastType = 'login' | 'data';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  color: string;
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ type: ToastType }>;
      const { type } = customEvent.detail;
      const id = Date.now().toString() + Math.random().toString();
      
      const newToast: Toast = {
        id,
        type,
        message: type === 'login' ? '⚠️ Login detected — this may reveal your identity' : '🔴 Personal data detected in form — anonymity at risk',
        color: type === 'login' ? 'bg-warning text-background' : 'bg-danger text-text',
      };

      setToasts((prev) => [...prev, newToast]);

      // Auto dismiss after 6 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    };

    window.addEventListener('toast:warning', handleToast);
    return () => window.removeEventListener('toast:warning', handleToast);
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl pointer-events-auto transition-all transform animate-in slide-in-from-top-4 fade-in ${toast.color}`}
        >
          <span className="font-medium">{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            className="p-1 hover:bg-black/10 rounded-md focus:outline-none"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
