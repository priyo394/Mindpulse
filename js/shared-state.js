const STORAGE_KEY = 'mindpulse_shared_state';

function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { notifications: [] };
  } catch (error) {
    return { notifications: [] };
  }
}

function safeWrite(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Shared state write failed', error);
  }
}

export function getSharedNotifications() {
  return safeRead().notifications || [];
}

export function addSharedNotification(notification) {
  const current = safeRead();
  const next = {
    ...current,
    notifications: [
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        title: notification.title || 'Reminder',
        message: notification.message || '',
        createdAt: new Date().toISOString(),
        userId: notification.userId || 'all'
      },
      ...(current.notifications || [])
    ].slice(0, 10)
  };
  safeWrite(next);
  return next.notifications;
}

export function subscribeSharedNotifications(onChange) {
  const emit = () => onChange(getSharedNotifications());
  emit();
  window.addEventListener('storage', emit);
  return () => window.removeEventListener('storage', emit);
}
