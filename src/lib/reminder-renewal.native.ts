/**
 * Tâche d’arrière-plan : prolonge la fenêtre de rappels sans ouvrir l’écran.
 * iOS ne garantit pas l’heure. Android (expo-background-task) exige en plus le réseau.
 * Le dernier créneau « ouvrez Zikru » couvre ce délai.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { syncStoredReminders, takeRescheduleFlag } from './reminder-sync.native';

export const REMINDER_RENEWAL_TASK = 'zikru-reminder-renewal';

TaskManager.defineTask(REMINDER_RENEWAL_TASK, async () => {
  try {
    await syncStoredReminders('background');
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Si le receveur a écrit une raison avant que React soit monté, on reprogramme tout de suite. */
void takeRescheduleFlag().then((flag) => {
  if (flag) void syncStoredReminders(flag);
});

export async function registerReminderRenewal(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(REMINDER_RENEWAL_TASK)) return;
    // 12 h : le système peut attendre plus longtemps. Minimum autorisé par l’API : 15 min.
    await BackgroundTask.registerTaskAsync(REMINDER_RENEWAL_TASK, { minimumInterval: 12 * 60 });
  } catch {
    // Expo Go, simulateur, ou tâche refusée : l’ouverture de l’app et le créneau de renouvellement restent.
  }
}

export async function unregisterReminderRenewal(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(REMINDER_RENEWAL_TASK)) await BackgroundTask.unregisterTaskAsync(REMINDER_RENEWAL_TASK);
  } catch {
    // rien à retirer
  }
}
