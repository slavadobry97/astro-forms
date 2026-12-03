import {useEffect, useState} from 'react';
import type {IssuedPass} from '../../shared/types/pass';

export interface PassExpiryState {
  isExpired: boolean;
  isExpiringSoon: boolean;
}

function computeExpiry(pass: IssuedPass): PassExpiryState {
  const expMs = Date.parse(pass.expiresAt);
  if (Number.isNaN(expMs)) {
    return {isExpired: false, isExpiringSoon: false};
  }
  const remaining = expMs - Date.now();
  return {
    isExpired: remaining <= 0,
    isExpiringSoon: remaining > 0 && remaining <= 30 * 60 * 1000,
  };
}

export function usePassExpiry(pass: IssuedPass): PassExpiryState {
  const [state, setState] = useState<PassExpiryState>(() => computeExpiry(pass));

  useEffect(() => {
    const update = () => setState(computeExpiry(pass));
    update();
    const id = window.setInterval(update, 15000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        update();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pass]);

  return state;
}
