import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface UsersModalProps {
  children: ReactNode;
  onClose: () => void;
  className?: string;
}

/** Backdrop that closes on Escape or on a press that starts on the backdrop itself. */
export function UsersModal({ children, onClose, className = "" }: UsersModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className={`users-screen users-modal ${className}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
