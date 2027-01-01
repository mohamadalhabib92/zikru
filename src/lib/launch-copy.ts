/** Textes de l’écran de secours. Hors catalogue : l’écran doit s’afficher même si l’i18n a échoué. */
export const LAUNCH_FALLBACK = {
  fr: {
    title: 'Zikru a rencontré une erreur',
    body: 'Vos données restent sur l’appareil. Touchez « Réessayer » ; si l’erreur persiste, faites une capture de cet écran.',
    again: 'Réessayer',
  },
  en: {
    title: 'Zikru ran into an error',
    body: 'Your data stays on the device. Tap “Retry”; if the error persists, take a screenshot of this screen.',
    again: 'Retry',
  },
  ar: {
    title: 'واجه ذِكرو خطأً',
    body: 'بياناتك باقية على الجهاز. المس «إعادة المحاولة»؛ وإن استمر الخطأ فالتقط صورة لهذه الشاشة.',
    again: 'إعادة المحاولة',
  },
} as const;
