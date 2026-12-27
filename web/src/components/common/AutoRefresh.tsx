'use client';

import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';

const REFRESH_EVERY_MS = 30_000;

/** A refresh would lose the page when offline, and an open review with it. */
const canRefresh = () =>
  navigator.onLine && !document.querySelector('dialog[open]');

/** Keeps a page that stays open up to date while computers confirm. */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      if (canRefresh()) router.refresh();
    };
    const start = () => {
      timer = window.setInterval(refresh, REFRESH_EVERY_MS);
    };
    const handleVisibility = () => {
      window.clearInterval(timer);
      if (document.hidden) return;
      refresh();
      start();
    };

    if (!document.hidden) start();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [router]);

  return null;
}
