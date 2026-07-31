import { useState, useCallback, useRef } from 'react';

export interface NotificationState {
  type: 'success' | 'error';
  message: string;
}

export function useNotification() {
  const [notification, setNotification] = useState<NotificationState | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const showNotification = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    timeoutRef.current = window.setTimeout(() => {
      setNotification(null);
    }, 3000);
  }, []);

  const hideNotification = useCallback(() => {
    setNotification(null);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, []);

  return { notification, showNotification, hideNotification };
}
