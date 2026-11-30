export default function Avatar({ name, size = 'md', online = false }) {
  const label = (name || 'M').slice(0, 1).toUpperCase();
  return <span className={`avatar avatar-${size}`} aria-label={name || 'member'}>
    <span>{label}</span>
    {online && <i className="presence-dot" />}
  </span>;
}
