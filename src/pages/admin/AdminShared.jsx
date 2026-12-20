import { Button, Modal, Tag } from "../../components/ui/index.js";

/** Consistent page header used by every admin screen. */
export function AdminPageHeader({ title, subtitle, actions }) {
  return (
    <header className="ad-pagehead">
      <div className="ad-pagehead__text">
        <h1 id="ad-page-title" className="ad-pagehead__title" tabIndex={-1}>
          {title}
        </h1>
        {subtitle && <p className="ad-pagehead__sub">{subtitle}</p>}
      </div>
      {actions && <div className="ad-pagehead__actions">{actions}</div>}
    </header>
  );
}

/** Live region for success and error toasts. */
export function AdminToast({ toast, onClose }) {
  return (
    <div className="ad-toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div
          className={`ad-toast${toast.tone === "error" ? " ad-toast--error" : ""}`}
          role={toast.tone === "error" ? "alert" : "status"}
        >
          <span className="ad-toast__text">{toast.message}</span>
          <button
            type="button"
            className="ad-toast__close"
            aria-label="Dismiss notification"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

/** Confirmation dialog built on the shared UI-kit Modal. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  busy = false,
  danger = true
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="ad-confirm__text">{message}</p>
      <div className="ad-confirm__actions">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button
          variant={danger ? "primary" : "primary"}
          onClick={onConfirm}
          loading={busy}
          id="ad-confirm-ok"
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

const STATUS_TONES = {
  published: "eco",
  draft: "outline",
  new: "coral",
  quoted: "tan",
  won: "eco",
  lost: "outline"
};

const STATUS_LABELS = {
  published: "Published",
  draft: "Draft",
  new: "New",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost"
};

export function StatusPill({ status }) {
  const key = String(status || "").toLowerCase();
  return <Tag tone={STATUS_TONES[key] || "outline"}>{STATUS_LABELS[key] || status}</Tag>;
}

/** Accessible empty state block. */
export function AdminEmpty({ title, text, action }) {
  return (
    <div className="ad-empty">
      <p className="ad-empty__title">{title}</p>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
