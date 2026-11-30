import { usePrayerReminders } from '@/lib/reminders';
import { useShortcuts } from '@/lib/use-shortcuts';
import { useWidgetSync } from '@/lib/widget-sync';

/** Rappels, widgets et raccourcis : après la première peinture. */
export function DeferredTabs({ prayers, wird, tasbih }: { prayers: string; wird: string; tasbih: string }) {
  usePrayerReminders();
  useWidgetSync();
  useShortcuts({ prayers, wird, tasbih });
  return null;
}
