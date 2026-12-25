import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useModalFocus } from "./useModalFocus";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** Tailwind width class for the panel. */
  widthClass?: string;
  children: ReactNode;
  /** Escape / backdrop click close it (off while a save is running). */
  dismissible?: boolean;
}

/** Modal sheet: blurred backdrop, panel rises in with a spring. */
export function Dialog({ open, onClose, title, widthClass = "max-w-md", children, dismissible = true }: DialogProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalFocus(panel, open, dismissible ? onClose : undefined);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="dialog"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-scrim backdrop-blur-sm"
            onClick={dismissible ? onClose : undefined}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title !== undefined ? titleId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className={`relative w-full ${widthClass} max-h-[calc(100vh-2rem)] flex flex-col rounded-card bg-popover border border-border-strong shadow-[0_24px_80px_-16px_rgb(0_0_0/0.6)] overflow-hidden`}
          >
            {title !== undefined && (
              <div className="flex items-center gap-3 px-5 pt-5 pb-3 shrink-0">
                <h2 id={titleId} className="flex-1 min-w-0 text-h2 font-bold truncate">{title}</h2>
                {dismissible && (
                  <button
                    onClick={onClose}
                    aria-label="Close"
                    className="w-8 h-8 -mr-1.5 rounded-full flex items-center justify-center text-text-dim hover:text-text hover:bg-hover-fill transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
