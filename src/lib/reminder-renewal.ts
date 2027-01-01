/**
 * Réexport web. Sur iOS et Android, un import de `@/lib/reminder-renewal`
 * résout `reminder-renewal.native.ts`, qui n’exporte pas l’installateur.
 * Le démarrage importe `@/lib/reminder-renewal-install`.
 */
export { installReminderRenewal } from './reminder-renewal-install';
