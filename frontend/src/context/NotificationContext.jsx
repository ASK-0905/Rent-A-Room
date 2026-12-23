import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

function buildWsUrl(token) {
  const origin = import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:8000';
  const wsOrigin = origin.replace(/^http/, 'ws');
  return token ? `${wsOrigin}/ws?token=${encodeURIComponent(token)}` : `${wsOrigin}/ws`;
}

export function NotificationProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [lastEvent, setLastEvent] = useState(null);
  const [activeToast, setActiveToast] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    function connect() {
      if (cancelled) return;
      const ws = new WebSocket(buildWsUrl(isAuthenticated ? token : null));
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          setLastEvent({ ...payload, receivedAt: Date.now() });

          if (
            payload.type === 'new_enquiry' ||
            payload.type === 'enquiry_updated' ||
            payload.type === 'booking_confirmed'
          ) {
            const item = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              ...payload,
              read: false,
            };
            setNotifications((prev) => [item, ...prev].slice(0, 20));
            setActiveToast(item);
            setTimeout(() => {
              setActiveToast((curr) => (curr?.id === item.id ? null : curr));
            }, 5000);
          }
        } catch {
          // Ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimerRef.current = setTimeout(connect, 4000);
        }
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [token, isAuthenticated]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        lastEvent,
        markAllRead,
      }}
    >
      {children}

      {activeToast && (
        <div className="live-toast" role="status">
          <Bell size={18} color="var(--primary-orange)" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{activeToast.title}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {activeToast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside a NotificationProvider');
  }
  return ctx;
}
