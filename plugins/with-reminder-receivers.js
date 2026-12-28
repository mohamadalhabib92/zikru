const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Receveur Android pour refaire les rappels après redémarrage, mise à jour,
 * changement d’heure ou de fuseau.
 *
 * Google Play n’autorise USE_EXACT_ALARM que pour un réveil, un minuteur ou un calendrier.
 * Ce plugin ne déclare pas cette permission. SCHEDULE_EXACT_ALARM est dans app.json.
 *
 * BOOT_COMPLETED et MY_PACKAGE_REPLACED sont aussi écoutés par expo-notifications,
 * qui repose les alarmes déjà enregistrées. TIME_SET et TIMEZONE_CHANGED ne le sont pas :
 * ce receveur note la raison et réveille le moteur JavaScript pour recalculer les heures.
 */
const RECEIVER = 'zikru.reminders.ReminderRescheduleReceiver';

const KOTLIN = `package zikru.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import expo.modules.apploader.AppLoaderProvider
import expo.modules.apploader.HeadlessAppLoader
import java.io.File

class ReminderRescheduleReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    try {
      File(context.filesDir, "zikru-reschedule-reason.txt").writeText(action)
    } catch (_: Throwable) {
    }
    if (
      action == Intent.ACTION_TIME_CHANGED ||
      action == Intent.ACTION_TIMEZONE_CHANGED ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      try {
        val restore = Intent(context, expo.modules.notifications.service.NotificationsService::class.java)
        restore.action = Intent.ACTION_BOOT_COMPLETED
        context.sendBroadcast(restore)
      } catch (_: Throwable) {
      }
      try {
        val loader = AppLoaderProvider.getLoader("react-native-headless", context)
        loader?.loadApp(context, HeadlessAppLoader.Params(context.packageName, null), null, null)
      } catch (_: Throwable) {
      }
    }
  }
}
`;

function withReminderReceivers(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const receivers = app.receiver ?? [];
    if (!receivers.some((r) => r.$?.['android:name'] === RECEIVER)) {
      receivers.push({
        $: { 'android:name': RECEIVER, 'android:enabled': 'true', 'android:exported': 'false' },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
              { $: { 'android:name': 'android.intent.action.TIME_SET' } },
              { $: { 'android:name': 'android.intent.action.TIMEZONE_CHANGED' } },
            ],
          },
        ],
      });
      app.receiver = receivers;
    }
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java/zikru/reminders');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'ReminderRescheduleReceiver.kt'), KOTLIN);
      return cfg;
    },
  ]);
}

module.exports = withReminderReceivers;
