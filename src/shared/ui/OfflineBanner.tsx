import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) {
    return null;
  }

  return (
    <Banner
      status="warning"
      title="Нет подключения к интернету"
      description="Активный электронный талон остаётся доступным офлайн. Для отправки новой заявки понадобится сеть."
    />
  );
}
