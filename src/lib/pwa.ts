// Service worker registration (vite-plugin-pwa). Offline after the first visit.
import { toast } from '../components/ui';

export function registerSW() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({
      onNeedRefresh() {
        toast('Versi baru 字路 tersedia. Memuat ulang…', 2500);
        setTimeout(() => update(true), 1500);
      },
      onOfflineReady() {
        toast('字路 siap dipakai offline.');
      },
    });
  }).catch(() => {});
}
