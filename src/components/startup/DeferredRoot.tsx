import { AudioPrefetch } from '@/components/AudioOffline';
import { useWatchSync } from '@/lib/use-watch-sync';

/** Montre et préchargement audio : après la première peinture, pas sur le chemin critique. */
export function DeferredRoot() {
  useWatchSync();
  return <AudioPrefetch />;
}
