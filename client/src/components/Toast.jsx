import React, { createContext, useContext, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertTriangle, X, Bell, Info } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children, value }) {
  const [toast, setToast] = useState(value || null);
  return (
    <ToastContext.Provider value={{ toast, setToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const ICONS = {
  success: CheckCircle2,
  error: AlertTriangle,
  warn: AlertTriangle,
  info: Info,
  default: Bell,
};
const COLORS = {
  success: "border-accent-green/40 bg-accent-green/10 text-accent-green",
  error: "border-accent-red/40 bg-accent-red/10 text-accent-red",
  warn: "border-accent-amber/40 bg-accent-amber/10 text-accent-amber",
  info: "border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan",
  default: "border-line-strong bg-bg-700 text-ink-100",
};

export function Toast({ toast, onClose }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          className="pointer-events-auto fixed bottom-5 right-5 z-50 max-w-sm"
        >
          <div className={`flex items-start gap-3 rounded-lg border p-3 shadow-lg backdrop-blur ${COLORS[toast.kind] || COLORS.default}`}>
            {React.createElement(ICONS[toast.kind] || ICONS.default, { className: "h-4 w-4 mt-0.5 shrink-0" })}
            <div className="flex-1 text-sm text-ink-100">{toast.text}</div>
            {onClose && (
              <button onClick={onClose} className="text-ink-300 hover:text-ink-100">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
