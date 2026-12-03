export const relativeTime = (value) => {
  if (!value) return 'just now';
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

export const fullTime = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

export const todayLabel = (value = new Date()) => new Intl.DateTimeFormat([], { weekday: 'long', month: 'long', day: 'numeric' }).format(value);

export const shortId = (value) => value ? `${String(value).slice(0, 6)}...${String(value).slice(-4)}` : 'unknown member';

export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.response?.status === 404 && error?.config?.url?.includes('/chat/')) {
    return 'The chat service route is unavailable. Restart the API gateway and chat service, then try again.';
  }
  return error?.response?.data?.message || error?.response?.data?.error || error?.message || fallback;
};
