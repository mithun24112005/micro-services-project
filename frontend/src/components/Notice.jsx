import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Notice({ children, tone = 'error', onDismiss }) {
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle;
  return <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    <Icon size={16} />
    <span>{children}</span>
    {onDismiss && <button className="icon-button notice-dismiss" onClick={onDismiss} aria-label="Dismiss"><X size={15} /></button>}
  </div>;
}
