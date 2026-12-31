/**
 * Interface : FR, EN, AR, DE, de-CH, puis les langues d'interface « à relire »
 * (tr, ur, id, fa, ha, sw, es, it, pt, ff, wo).
 * - Ces chaînes sont l'INTERFACE (boutons, titres), jamais des traductions religieuses.
 * - Du‘as non coraniques, Noms et fiqh : pas de nouvelle langue (contentLang reste fr / en / ar).
 *   Le sens du Coran suit l’édition citée dans quran-licenses.ts (QuranEnc ou Hamidullah / Pickthall).
 * - `review: true` : catalogue d'interface montré, mais pas encore relu par un humain.
 *   Ce n'est pas une validation savante.
 * - de-CH : allemand standard suisse (« ss » au lieu de « ß »), même catalogue que `de`.
 */
import { CHROME } from './ui-cat/chrome';

/**
 * - `pending` : aucune traduction disponible (repli français) → masquée des sélecteurs (sauf si déjà choisie).
 * - `review` : traduction d'interface présente mais NON RELUE par un humain (passe 6 : allemand) → toujours signalée.
 */
export type Lang = 'fr' | 'en' | 'de' | 'de-CH' | 'ar' | 'tr' | 'ur' | 'id' | 'fa' | 'ha' | 'sw' | 'es' | 'it' | 'pt' | 'ff' | 'wo';
export const LANGS: { code: Lang; label: string; pending?: boolean; review?: boolean }[] = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch', review: true },
  { code: 'de-CH', label: 'Deutsch (Schweiz)', review: true },
  { code: 'ar', label: 'العربية' },
  { code: 'tr', label: 'Türkçe', review: true },
  { code: 'ur', label: 'اردو', review: true },
  { code: 'id', label: 'Bahasa Indonesia', review: true },
  { code: 'fa', label: 'فارسی', review: true },
  { code: 'ha', label: 'Hausa', review: true },
  { code: 'sw', label: 'Kiswahili', review: true },
  { code: 'es', label: 'Español', review: true },
  { code: 'it', label: 'Italiano', review: true },
  { code: 'pt', label: 'Português', review: true },
  { code: 'ff', label: 'Pulaar', review: true },
  { code: 'wo', label: 'Wolof', review: true },
];

const fr = {
  tab_home: 'Accueil', prayer_times: 'Horaires de prière', sec_growth: 'PLATEFORME DE PROGRESSION', sec_knowledge: 'SAVOIR ISLAMIQUE', sec_prayer: 'PRIÈRE & DHIKR', sec_songs: 'MUSIQUE SPIRITUELLE', sec_community: 'CALENDRIER & COMMUNAUTÉ', tijani: 'Voie Tijani', wird: 'Wird quotidien', sahw: 'Correction de la prière', adilla: 'Adilla (preuves)', kahf: 'Sourate al-Kahf', songs: 'Musique spirituelle', community: 'Communauté', weather: 'Météo', qibla_aligned: 'Face à la Qibla', qibla_turn: 'Tournez de', qibla_right: 'vers la droite', qibla_left: 'vers la gauche', reflection: 'Réflexion',
  tab_prayers: 'Prières', tab_qibla: 'Qibla', tab_tasbih: 'Tasbih', tab_dhikr: 'Dhikr', tab_settings: 'Réglages',
  tab_read: 'Lire', tab_more: 'Plus', search: 'Rechercher', search_ph: 'Noms, du‘as, versets, zikrs…', no_results: 'Aucun résultat', see_all: 'Tout voir', skip: 'Passer', back: 'Retour', done: 'Terminé',
  appearance: 'Apparence', app_system: 'Système', app_light: 'Clair', app_dark: 'Sombre', display: 'Affichage', tools: 'Outils', spiritual_path: 'Cheminement', about: 'À propos',
  greet_morning: 'Bonjour', greet_evening: 'Bonsoir', continue_where: 'Reprendre', quick_start: 'Accès rapide', streak: 'Série', days: 'jours', verse_of_day: 'Verset du jour', dua_of_day: 'Du‘a du jour', today_practice: 'Pratique du jour', my_zikrs: 'Mes zikrs', explore: 'Explorer', last_read: 'Dernière lecture', open: 'Ouvrir',
  reminders: 'Rappels de prière', reminders_hint: 'Une notification à l’heure de chaque prière, calculée sur l’appareil, sans serveur.', onb_lang: 'Choisissez votre langue', onb_madhab: 'Votre école de fiqh', onb_madhab_sub: 'Utilisée pour les rubriques de fiqh. Modifiable à tout moment.', onb_location: 'Votre lieu', onb_location_sub: 'Pour des horaires de prière et une qibla exacts. Calculés sur l’appareil.', onb_notif: 'Rappels', onb_ble: 'Compteur Bluetooth', onb_ble_sub: 'Vous avez un tasbih électronique ou un compteur de dhikr Bluetooth ? Connectez-le maintenant ou plus tard.', onb_ble_btn: 'Connecter un compteur', onb_done: 'Tout est prêt', onb_done_sub: 'Qu’Allah facilite votre pratique.', maliki: 'Maliki', shafii: 'Shafi‘i', notif_title: 'Notifications', notif_prayers: 'Prières notifiées', notif_before: 'Rappel avant l’adhan', notif_friday: 'Vendredi : al-Kahf et Jumu‘a', notif_adhkar: 'Adhkar du matin et du soir', notif_wird: 'Wird, Wazifa et Hailala', notif_denied: 'Notifications refusées : autorisez-les dans Réglages > Zikru > Notifications.', notif_at: 'C’est l’heure de la prière.', notif_in: 'dans {n} min', kahf_t: 'Vendredi · Sourate al-Kahf', kahf_b: 'Lisez al-Kahf et multipliez les prières sur le Prophète ﷺ.', jumua_t: 'Jumu‘a', jumua_b: 'La prière du vendredi approche.', am_t: 'Adhkar du matin', pm_t: 'Adhkar du soir', adhkar_b: 'Quelques minutes pour vos invocations.', wird_am: 'Wird al-Lazim · matin', wird_pm: 'Wird al-Lazim · soir', wazifa_t: 'Wazifa', hailala_t: 'Hailala du vendredi', wird_b: 'Ouvrez votre programme du jour.', quran_rem_t: 'Coran · votre lecture du jour', quran_rem_b: 'Votre wird de khatma et votre révision vous attendent.', notif_quran: 'Lecture du Coran (khatma, révision)', notif_quran_fajr: 'Après le Fajr', notif_quran_isha: 'Après le ‘Isha', notif_off: 'Non', paused_t: 'Adhan à renouveler', paused_b: 'Ouvrez Zikru pour continuer à recevoir l’adhan', notif_scheduled: '{n} rappels programmés', notif_test: 'Tester une notification', notif_test_b: 'Les rappels de prière fonctionnent.', notif_quiet: 'Heures calmes', notif_quiet_hint: 'Aucun rappel secondaire (avant l’adhan, adhkar, wird, Coran, bilan) pendant ce créneau. Les adhans restent réglés prière par prière.', notif_quiet_from: 'De', notif_quiet_to: 'À', notif_recap: 'Bilan privé de la semaine (dimanche soir)', recap_t: 'Votre semaine', recap_b: 'Votre bilan privé de la semaine est prêt.', notif_types: 'Rappels par type', w_next: 'Prochaine prière', w_tasbih: 'Tasbih', w_dhikr: 'Dhikr du jour', w_none: 'Aucun contenu approuvé pour l’instant', w_suhur: 'Fin du suhur · Fajr', w_iftar: 'Iftar · Maghrib', ram_suhur_t: 'Suhur · fin à {t}', ram_suhur_b: 'Fajr calculé : {f} · {p}', ram_iftar: 'Iftar', ram_iftar_b: 'C’est l’heure du Maghrib.', ram_zakat_t: 'Zakat al-fitr', ram_zakat_b: 'Rappel que vous avez programmé ; montant indiqué par vous ou votre mosquée.', grat_t: 'Gratitude du soir', grat_b: 'Notez, si vous le souhaitez, jusqu’à trois bienfaits de la journée.', w_suhur_m: 'Fin du suhur · {n} min avant le Fajr (votre marge)', sc_wird: 'Démarrer mon wird', sc_tasbih: 'Ouvrir le tasbih', offline_q: 'Coran hors-ligne', offline_q_dl: 'Télécharger la traduction pour la recherche hors-ligne', offline_q_ok: 'Recherche hors-ligne : arabe + traduction', offline_q_ar: 'Recherche hors-ligne en arabe ; la traduction se télécharge à la première recherche.', verses: 'Versets', qibla_calib: 'Calibrez la boussole : décrivez un 8 avec le téléphone, loin des objets métalliques.', distance_mecca: 'Distance jusqu’à La Mecque',
  today: "Aujourd'hui", next_prayer: 'Prochaine prière', in: 'dans', now: 'En cours', past: 'Passée', upcoming: 'À venir', current: 'Actuelle',
  fajr: 'Fajr', sunrise: 'Lever du soleil', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
  location: 'Lieu', method: 'Méthode de calcul', madhab: 'Calcul de l’heure de l’Asr', shafi: 'Standard (Shafi‘i, Maliki, Hanbali)', hanafi: 'Hanafi',
  use_gps: 'Utiliser ma position', choose_city: 'Choisir une ville', example_location: 'Lieu d’exemple — réglez votre ville',
  qibla_title: 'Direction de la Qibla', qibla_from_north: 'depuis le nord géographique', compass_live: 'Boussole active', compass_unavailable: 'Boussole indisponible : orientez-vous avec l’angle depuis le nord.',
  last_position: 'Dernière position connue', distance_kaaba: 'Distance jusqu’à la Kaaba',
  tasbih_title: 'Tasbih', tap_to_count: 'Touchez pour compter', reset: 'Réinitialiser', target: 'Objectif', save_session: 'Enregistrer la session', history: 'Historique', no_history: 'Aucune session enregistrée.', cycle_done: 'Objectif atteint',
  dhikr_title: 'Dhikr', source: 'Source', no_content: 'Aucun contenu approuvé pour le moment.', translation_pending: 'Traduction en attente de validation', translation_review: 'Traduction de l’interface pas encore relue par un humain : merci de signaler les erreurs.',
  settings_title: 'Réglages', language: 'Langue', hijri_offset: 'Ajustement hégirien (jours)', audio: 'Voix (adhan / Bilal)', play: 'Écouter', pause: 'Pause', audio_missing: 'Fichier audio non fourni : lecture désactivée (aucun crash).',
  sources_title: 'Sources & Méthodologie', ring: 'Compteurs Bluetooth compatibles', simulation: 'Simulation', config_missing: 'Configuration manquante', content_admin: 'Workflow de contenu', audit: 'Audit interne', reset_data: 'Effacer les données locales',
  onboarding_welcome: 'Bienvenue sur Zikru', onboarding_sub: 'Prière, qibla et dhikr — calme, hors-ligne, sans publicité.', onb_locale_title: 'Langue, lieu et horaires', onb_locale_sub: 'Une minute pour des horaires de prière et de Ramadan justes, calculés sur l’appareil.', onb_method_hint: 'Méthode de calcul', onb_notif_title: 'Rappels utiles', onb_notif_sub: 'Facultatif. Tout se change ensuite dans Réglages. Rien n’est envoyé à un serveur.', onb_adhan: 'Adhan à l’heure de la prière', onb_adhan_value: 'Une notification quand l’heure d’une prière arrive, calculée ici.', onb_fast: 'Suhur et iftar', onb_fast_value: 'Pendant le Ramadan : un rappel avant la fin du suhur (Fajr) et à l’iftar (Maghrib).', onb_enter_title: 'C’est parti', onb_enter_sub: 'Ouvrez tout de suite l’accueil, le Coran ou le dhikr.', onb_home: 'Accueil', onb_quran: 'Coran', onb_dhikr: 'Dhikr', onb_more_langs: 'Autres langues', continue: 'Continuer', start: 'Commencer',
  offline_ready: 'Fonctionne hors-ligne', cancel: 'Annuler', save: 'Enregistrer', close: 'Fermer',
};
export type Dict = typeof fr;

const en: Dict = {
  tab_home: 'Home', prayer_times: 'Prayer times', sec_growth: 'GROWTH PLATFORM', sec_knowledge: 'ISLAMIC KNOWLEDGE', sec_prayer: 'PRAYER & DHIKR', sec_songs: 'SPIRITUAL MUSIC', sec_community: 'CALENDAR & COMMUNITY', tijani: 'Tijani Path', wird: 'Daily Wird', sahw: 'Prayer correction', adilla: 'Adilla (evidence)', kahf: 'Surah al-Kahf', songs: 'Spiritual music', community: 'Community', weather: 'Weather', qibla_aligned: 'Facing the Qibla', qibla_turn: 'Turn by', qibla_right: 'to the right', qibla_left: 'to the left', reflection: 'Reflection',
  tab_prayers: 'Prayers', tab_qibla: 'Qibla', tab_tasbih: 'Tasbih', tab_dhikr: 'Dhikr', tab_settings: 'Settings',
  tab_read: 'Read', tab_more: 'More', search: 'Search', search_ph: 'Names, du‘as, verses, zikrs…', no_results: 'No results', see_all: 'See all', skip: 'Skip', back: 'Back', done: 'Done',
  appearance: 'Appearance', app_system: 'System', app_light: 'Light', app_dark: 'Dark', display: 'Display', tools: 'Tools', spiritual_path: 'Spiritual path', about: 'About',
  greet_morning: 'Good morning', greet_evening: 'Good evening', continue_where: 'Continue', quick_start: 'Quick access', streak: 'Streak', days: 'days', verse_of_day: 'Verse of the day', dua_of_day: 'Du‘a of the day', today_practice: 'Today’s practice', my_zikrs: 'My zikrs', explore: 'Explore', last_read: 'Last read', open: 'Open',
  reminders: 'Prayer reminders', reminders_hint: 'A notification at each prayer time, computed on the device, no server.', onb_lang: 'Choose your language', onb_madhab: 'Your school of fiqh', onb_madhab_sub: 'Used for the fiqh sections. You can change it any time.', onb_location: 'Your location', onb_location_sub: 'For accurate prayer times and qibla. Computed on the device.', onb_notif: 'Reminders', onb_ble: 'Bluetooth counter', onb_ble_sub: 'Have an electronic tasbih or a Bluetooth dhikr counter? Connect it now or later.', onb_ble_btn: 'Connect a counter', onb_done: 'All set', onb_done_sub: 'May Allah make your practice easy.', maliki: 'Maliki', shafii: 'Shafi‘i', notif_title: 'Notifications', notif_prayers: 'Notified prayers', notif_before: 'Reminder before the adhan', notif_friday: 'Friday: al-Kahf and Jumu‘a', notif_adhkar: 'Morning and evening adhkar', notif_wird: 'Wird, Wazifa and Hailala', notif_denied: 'Notifications are off: allow them in Settings > Zikru > Notifications.', notif_at: 'It is time for prayer.', notif_in: 'in {n} min', kahf_t: 'Friday · Surah al-Kahf', kahf_b: 'Read al-Kahf and send abundant blessings on the Prophet ﷺ.', jumua_t: 'Jumu‘a', jumua_b: 'The Friday prayer is coming up.', am_t: 'Morning adhkar', pm_t: 'Evening adhkar', adhkar_b: 'A few minutes for your remembrance.', wird_am: 'Wird al-Lazim · morning', wird_pm: 'Wird al-Lazim · evening', wazifa_t: 'Wazifa', hailala_t: 'Friday Hailala', wird_b: 'Open today’s programme.', quran_rem_t: 'Qur’an · today’s reading', quran_rem_b: 'Your khatma portion and your review are waiting.', notif_quran: 'Qur’an reading (khatma, review)', notif_quran_fajr: 'After Fajr', notif_quran_isha: 'After ‘Isha', notif_off: 'Off', paused_t: 'Renew the adhan', paused_b: 'Open Zikru to keep receiving the adhan', notif_scheduled: '{n} reminders scheduled', notif_test: 'Send a test notification', notif_test_b: 'Prayer reminders are working.', notif_quiet: 'Quiet hours', notif_quiet_hint: 'No secondary reminder (before adhan, adhkar, wird, Qur’an, recap) during this window. Adhans stay set prayer by prayer.', notif_quiet_from: 'From', notif_quiet_to: 'To', notif_recap: 'Private weekly recap (Sunday evening)', recap_t: 'Your week', recap_b: 'Your private weekly recap is ready.', notif_types: 'Reminders by type', w_next: 'Next prayer', w_tasbih: 'Tasbih', w_dhikr: 'Dhikr of the day', w_none: 'No approved content yet', w_suhur: 'End of suhur · Fajr', w_iftar: 'Iftar · Maghrib', ram_suhur_t: 'Suhur · ends at {t}', ram_suhur_b: 'Calculated Fajr: {f} · {p}', ram_iftar: 'Iftar', ram_iftar_b: 'It is Maghrib time.', ram_zakat_t: 'Zakat al-fitr', ram_zakat_b: 'Reminder you set; amount as given by you or your mosque.', grat_t: 'Evening gratitude', grat_b: 'If you wish, note up to three blessings from your day.', w_suhur_m: 'End of suhur · {n} min before Fajr (your margin)', sc_wird: 'Start my wird', sc_tasbih: 'Open tasbih', offline_q: 'Offline Qur’an', offline_q_dl: 'Download the translation for offline search', offline_q_ok: 'Offline search: Arabic + translation', offline_q_ar: 'Offline search in Arabic; the translation downloads on first search.', verses: 'Verses', qibla_calib: 'Calibrate the compass: move the phone in a figure 8, away from metal.', distance_mecca: 'Distance to Makkah',
  today: 'Today', next_prayer: 'Next prayer', in: 'in', now: 'Now', past: 'Past', upcoming: 'Upcoming', current: 'Current',
  fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
  location: 'Location', method: 'Calculation method', madhab: 'Asr time calculation', shafi: 'Standard (Shafi‘i, Maliki, Hanbali)', hanafi: 'Hanafi',
  use_gps: 'Use my location', choose_city: 'Choose a city', example_location: 'Example location — set your city',
  qibla_title: 'Qibla direction', qibla_from_north: 'from true north', compass_live: 'Compass active', compass_unavailable: 'Compass unavailable: use the angle from north.',
  last_position: 'Last known position', distance_kaaba: 'Distance to the Kaaba',
  tasbih_title: 'Tasbih', tap_to_count: 'Tap to count', reset: 'Reset', target: 'Target', save_session: 'Save session', history: 'History', no_history: 'No saved session yet.', cycle_done: 'Target reached',
  dhikr_title: 'Dhikr', source: 'Source', no_content: 'No approved content yet.', translation_pending: 'Translation pending approval', translation_review: 'Interface translation not yet reviewed by a human: please report any errors.',
  settings_title: 'Settings', language: 'Language', hijri_offset: 'Hijri adjustment (days)', audio: 'Voice (adhan / Bilal)', play: 'Play', pause: 'Pause', audio_missing: 'Audio file not provided: playback disabled (no crash).',
  sources_title: 'Sources & Methodology', ring: 'Compatible Bluetooth counters', simulation: 'Simulation', config_missing: 'Missing configuration', content_admin: 'Content workflow', audit: 'Internal audit', reset_data: 'Erase local data',
  onboarding_welcome: 'Welcome to Zikru', onboarding_sub: 'Prayer, qibla and dhikr — calm, offline, ad-free.', onb_locale_title: 'Language, place and times', onb_locale_sub: 'A minute for accurate prayer and Ramadan times, computed on this device.', onb_method_hint: 'Calculation method', onb_notif_title: 'Useful reminders', onb_notif_sub: 'Optional. You can change everything later in Settings. Nothing is sent to a server.', onb_adhan: 'Adhan at prayer time', onb_adhan_value: 'A notification when a prayer time arrives, computed here.', onb_fast: 'Suhur and iftar', onb_fast_value: 'During Ramadan: a reminder before suhur ends (Fajr) and at iftar (Maghrib).', onb_enter_title: 'You are in', onb_enter_sub: 'Open Home, the Qur’an or dhikr right away.', onb_home: 'Home', onb_quran: 'Qur’an', onb_dhikr: 'Dhikr', onb_more_langs: 'Other languages', continue: 'Continue', start: 'Start',
  offline_ready: 'Works offline', cancel: 'Cancel', save: 'Save', close: 'Close',
};

const de: Dict = {
  tab_home: 'Start', prayer_times: 'Gebetszeiten', sec_growth: 'WACHSTUM', sec_knowledge: 'ISLAMISCHES WISSEN', sec_prayer: 'GEBET & DHIKR', sec_songs: 'GEISTLICHE MUSIK', sec_community: 'KALENDER & GEMEINSCHAFT', tijani: 'Tijani-Weg', wird: 'Tägliches Wird', sahw: 'Gebetskorrektur', adilla: 'Adilla (Belege)', kahf: 'Sure al-Kahf', songs: 'Geistliche Musik', community: 'Gemeinschaft', weather: 'Wetter', qibla_aligned: 'Zur Qibla ausgerichtet', qibla_turn: 'Drehen Sie um', qibla_right: 'nach rechts', qibla_left: 'nach links', reflection: 'Besinnung',
  tab_prayers: 'Gebete', tab_qibla: 'Qibla', tab_tasbih: 'Tasbih', tab_dhikr: 'Dhikr', tab_settings: 'Einstellungen',
  tab_read: 'Lesen', tab_more: 'Mehr', search: 'Suchen', search_ph: 'Namen, Duas, Verse, Zikrs…', no_results: 'Keine Ergebnisse', see_all: 'Alle', skip: 'Überspringen', back: 'Zurück', done: 'Fertig',
  appearance: 'Darstellung', app_system: 'System', app_light: 'Hell', app_dark: 'Dunkel', display: 'Anzeige', tools: 'Werkzeuge', spiritual_path: 'Spiritueller Weg', about: 'Über',
  greet_morning: 'Guten Morgen', greet_evening: 'Guten Abend', continue_where: 'Fortsetzen', quick_start: 'Schnellzugriff', streak: 'Serie', days: 'Tage', verse_of_day: 'Vers des Tages', dua_of_day: 'Dua des Tages', today_practice: 'Heutige Praxis', my_zikrs: 'Meine Zikrs', explore: 'Entdecken', last_read: 'Zuletzt gelesen', open: 'Öffnen',
  reminders: 'Gebetserinnerungen', reminders_hint: 'Eine Mitteilung zu jeder Gebetszeit, auf dem Gerät berechnet, ohne Server.', onb_lang: 'Sprache wählen', onb_madhab: 'Ihre Rechtsschule', onb_madhab_sub: 'Für die Fiqh-Rubriken. Jederzeit änderbar.', onb_location: 'Ihr Ort', onb_location_sub: 'Für genaue Gebetszeiten und Qibla. Auf dem Gerät berechnet.', onb_notif: 'Erinnerungen', onb_ble: 'Bluetooth-Zähler', onb_ble_sub: 'Elektronischer Tasbih oder einen Bluetooth-Dhikr-Zähler? Jetzt oder später verbinden.', onb_ble_btn: 'Zähler verbinden', onb_done: 'Alles bereit', onb_done_sub: 'Möge Allah Ihnen die Praxis erleichtern.', maliki: 'Maliki', shafii: 'Schafiʿi', notif_title: 'Mitteilungen', notif_prayers: 'Gebete mit Mitteilung', notif_before: 'Erinnerung vor dem Adhan', notif_friday: 'Freitag: al-Kahf und Dschumʿa', notif_adhkar: 'Morgen- und Abend-Adhkar', notif_wird: 'Wird, Wazifa und Hailala', notif_denied: 'Mitteilungen sind aus: in Einstellungen > Zikru > Mitteilungen erlauben.', notif_at: 'Es ist Gebetszeit.', notif_in: 'in {n} Min.', kahf_t: 'Freitag · Sure al-Kahf', kahf_b: 'Lies al-Kahf und sprich viele Segenswünsche auf den Propheten ﷺ.', jumua_t: 'Dschumʿa', jumua_b: 'Das Freitagsgebet naht.', am_t: 'Morgen-Adhkar', pm_t: 'Abend-Adhkar', adhkar_b: 'Ein paar Minuten für dein Gedenken.', wird_am: 'Wird al-Lazim · Morgen', wird_pm: 'Wird al-Lazim · Abend', wazifa_t: 'Wazifa', hailala_t: 'Freitags-Hailala', wird_b: 'Öffne das heutige Programm.', quran_rem_t: 'Koran · deine heutige Lesung', quran_rem_b: 'Dein Khatma-Abschnitt und deine Wiederholung warten.', notif_quran: 'Koranlesung (Khatma, Wiederholung)', notif_quran_fajr: 'Nach Fadschr', notif_quran_isha: 'Nach ʿIscha', notif_off: 'Aus', paused_t: 'Adhan erneuern', paused_b: 'Öffne Zikru, um den Adhan weiter zu empfangen', notif_scheduled: '{n} Erinnerungen geplant', notif_test: 'Test-Mitteilung senden', notif_test_b: 'Gebetserinnerungen funktionieren.', notif_quiet: 'Ruhezeiten', notif_quiet_hint: 'Keine Neben-Erinnerung (vor dem Adhan, Adhkar, Wird, Koran, Rückblick) in diesem Zeitraum. Adhans bleiben je Gebet eingestellt.', notif_quiet_from: 'Von', notif_quiet_to: 'Bis', notif_recap: 'Privater Wochenrückblick (Sonntagabend)', recap_t: 'Deine Woche', recap_b: 'Dein privater Wochenrückblick ist bereit.', notif_types: 'Erinnerungen nach Art', w_next: 'Nächstes Gebet', w_tasbih: 'Tasbih', w_dhikr: 'Dhikr des Tages', w_none: 'Noch kein freigegebener Inhalt', w_suhur: 'Ende des Suhur · Fadschr', w_iftar: 'Iftar · Maghrib', ram_suhur_t: 'Suhur · endet um {t}', ram_suhur_b: 'Berechneter Fadschr: {f} · {p}', ram_iftar: 'Iftar', ram_iftar_b: 'Es ist Maghrib-Zeit.', ram_zakat_t: 'Zakat al-Fitr', ram_zakat_b: 'Ihre geplante Erinnerung; Betrag laut Ihnen oder Ihrer Moschee.', grat_t: 'Dankbarkeit am Abend', grat_b: 'Wenn du möchtest, notiere bis zu drei Segnungen deines Tages.', w_suhur_m: 'Ende des Suhur · {n} Min. vor dem Fadschr (Ihre Marge)', sc_wird: 'Meinen Wird beginnen', sc_tasbih: 'Tasbih öffnen', offline_q: 'Koran offline', offline_q_dl: 'Übersetzung für Offline-Suche laden', offline_q_ok: 'Offline-Suche: Arabisch + Übersetzung', offline_q_ar: 'Offline-Suche auf Arabisch; die Übersetzung wird bei der ersten Suche geladen.', verses: 'Verse', qibla_calib: 'Kompass kalibrieren: Telefon in einer 8 bewegen, fern von Metall.', distance_mecca: 'Entfernung nach Mekka',
  today: 'Heute', next_prayer: 'Nächstes Gebet', in: 'in', now: 'Jetzt', past: 'Vorbei', upcoming: 'Bevorstehend', current: 'Aktuell',
  fajr: 'Fajr', sunrise: 'Sonnenaufgang', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
  location: 'Ort', method: 'Berechnungsmethode', madhab: 'Berechnung der Asr-Zeit', shafi: 'Standard (Schafiʿi, Maliki, Hanbali)', hanafi: 'Hanafi',
  use_gps: 'Meinen Standort verwenden', choose_city: 'Stadt wählen', example_location: 'Beispielort — bitte Stadt einstellen',
  qibla_title: 'Qibla-Richtung', qibla_from_north: 'von geografisch Nord', compass_live: 'Kompass aktiv', compass_unavailable: 'Kompass nicht verfügbar: Winkel ab Norden verwenden.',
  last_position: 'Letzte bekannte Position', distance_kaaba: 'Entfernung zur Kaaba',
  tasbih_title: 'Tasbih', tap_to_count: 'Tippen zum Zählen', reset: 'Zurücksetzen', target: 'Ziel', save_session: 'Sitzung speichern', history: 'Verlauf', no_history: 'Noch keine Sitzung gespeichert.', cycle_done: 'Ziel erreicht',
  dhikr_title: 'Dhikr', source: 'Quelle', no_content: 'Noch keine freigegebenen Inhalte.', translation_pending: 'Übersetzung wartet auf Freigabe', translation_review: 'Übersetzung wird geprüft: Die Oberfläche wurde noch nicht von Menschen gegengelesen. Bitte melden Sie Fehler.',
  settings_title: 'Einstellungen', language: 'Sprache', hijri_offset: 'Hidschri-Anpassung (Tage)', audio: 'Stimme (Adhan / Bilal)', play: 'Abspielen', pause: 'Pause', audio_missing: 'Audiodatei fehlt: Wiedergabe deaktiviert (kein Absturz).',
  sources_title: 'Quellen & Methodik', ring: 'Kompatible Bluetooth-Zähler', simulation: 'Simulation', config_missing: 'Fehlende Konfiguration', content_admin: 'Inhalts-Workflow', audit: 'Internes Audit', reset_data: 'Lokale Daten löschen',
  onboarding_welcome: 'Willkommen bei Zikru', onboarding_sub: 'Gebet, Qibla und Dhikr — ruhig, offline, werbefrei.', onb_locale_title: 'Sprache, Ort und Zeiten', onb_locale_sub: 'Eine Minute für genaue Gebets- und Ramadanzeiten, auf diesem Gerät berechnet.', onb_method_hint: 'Berechnungsmethode', onb_notif_title: 'Nützliche Erinnerungen', onb_notif_sub: 'Freiwillig. Alles lässt sich später in den Einstellungen ändern. Nichts geht an einen Server.', onb_adhan: 'Adhan zur Gebetszeit', onb_adhan_value: 'Eine Mitteilung, wenn eine Gebetszeit kommt, hier berechnet.', onb_fast: 'Suhur und Iftar', onb_fast_value: 'Im Ramadan: eine Erinnerung vor dem Ende des Suhur (Fadschr) und zum Iftar (Maghrib).', onb_enter_title: 'Es kann losgehen', onb_enter_sub: 'Öffnen Sie gleich Start, den Koran oder den Dhikr.', onb_home: 'Start', onb_quran: 'Koran', onb_dhikr: 'Dhikr', onb_more_langs: 'Weitere Sprachen', continue: 'Weiter', start: 'Los geht’s',
  offline_ready: 'Funktioniert offline', cancel: 'Abbrechen', save: 'Speichern', close: 'Schliessen',
};

const ar: Dict = {
  tab_home: 'الرئيسية', prayer_times: 'مواقيت الصلاة', sec_growth: 'منصة الترقي', sec_knowledge: 'العلم الشرعي', sec_prayer: 'الصلاة والذكر', sec_songs: 'موسيقى روحية', sec_community: 'التقويم والجماعة', tijani: 'الطريقة التجانية', wird: 'الورد اليومي', sahw: 'سجود السهو', adilla: 'الأدلة', kahf: 'سورة الكهف', songs: 'موسيقى روحية', community: 'الجماعة', weather: 'الطقس', qibla_aligned: 'أنت مستقبل القبلة', qibla_turn: 'استدر بمقدار', qibla_right: 'نحو اليمين', qibla_left: 'نحو اليسار', reflection: 'تأمل',
  tab_prayers: 'الصلوات', tab_qibla: 'القبلة', tab_tasbih: 'التسبيح', tab_dhikr: 'الأذكار', tab_settings: 'الإعدادات',
  tab_read: 'اقرأ', tab_more: 'المزيد', search: 'بحث', search_ph: 'الأسماء، الأدعية، الآيات، الأذكار…', no_results: 'لا نتائج', see_all: 'عرض الكل', skip: 'تخطٍّ', back: 'رجوع', done: 'تم',
  appearance: 'المظهر', app_system: 'النظام', app_light: 'فاتح', app_dark: 'داكن', display: 'العرض', tools: 'أدوات', spiritual_path: 'السلوك', about: 'حول',
  greet_morning: 'صباح الخير', greet_evening: 'مساء الخير', continue_where: 'متابعة', quick_start: 'وصول سريع', streak: 'المواظبة', days: 'أيام', verse_of_day: 'آية اليوم', dua_of_day: 'دعاء اليوم', today_practice: 'ورد اليوم', my_zikrs: 'أذكاري', explore: 'استكشاف', last_read: 'آخر قراءة', open: 'فتح',
  reminders: 'تنبيهات الصلاة', reminders_hint: 'إشعار عند كل صلاة، يُحسب على الجهاز دون خادم.', onb_lang: 'اختر لغتك', onb_madhab: 'مذهبك الفقهي', onb_madhab_sub: 'يُستعمل في أبواب الفقه. يمكن تغييره في أي وقت.', onb_location: 'موقعك', onb_location_sub: 'لمواقيت صلاة وقبلة دقيقة. يُحسب على الجهاز.', onb_notif: 'التنبيهات', onb_ble: 'عداد بلوتوث', onb_ble_sub: 'لديك سبحة إلكترونية أو عدّاد ذكر بالبلوتوث؟ اربطه الآن أو لاحقًا.', onb_ble_btn: 'ربط عداد', onb_done: 'كل شيء جاهز', onb_done_sub: 'يسّر الله عبادتك.', maliki: 'المالكي', shafii: 'الشافعي', notif_title: 'الإشعارات', notif_prayers: 'الصلوات المنبَّه عليها', notif_before: 'تذكير قبل الأذان', notif_friday: 'الجمعة: الكهف وصلاة الجمعة', notif_adhkar: 'أذكار الصباح والمساء', notif_wird: 'الورد والوظيفة والهيللة', notif_denied: 'الإشعارات معطلة: فعّلها من الإعدادات > Zikru > الإشعارات.', notif_at: 'حان وقت الصلاة.', notif_in: 'بعد {n} دقيقة', kahf_t: 'الجمعة · سورة الكهف', kahf_b: 'اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ.', jumua_t: 'الجمعة', jumua_b: 'اقترب وقت صلاة الجمعة.', am_t: 'أذكار الصباح', pm_t: 'أذكار المساء', adhkar_b: 'دقائق لذكر الله.', wird_am: 'الورد اللازم · الصباح', wird_pm: 'الورد اللازم · المساء', wazifa_t: 'الوظيفة', hailala_t: 'هيللة الجمعة', wird_b: 'افتح برنامج اليوم.', quran_rem_t: 'القرآن · وردك اليومي', quran_rem_b: 'وردك من الختمة ومراجعتك في انتظارك.', notif_quran: 'قراءة القرآن (الختمة، المراجعة)', notif_quran_fajr: 'بعد الفجر', notif_quran_isha: 'بعد العشاء', notif_off: 'لا', paused_t: 'جدّد الأذان', paused_b: 'افتح Zikru لمواصلة تلقّي الأذان', notif_scheduled: '{n} تذكيرًا مبرمجًا', notif_test: 'إرسال إشعار تجريبي', notif_test_b: 'تذكيرات الصلاة تعمل.', notif_quiet: 'ساعات الهدوء', notif_quiet_hint: 'لا تذكيرات ثانوية (قبل الأذان، الأذكار، الورد، القرآن، الحصيلة) خلال هذه الفترة. يبقى الأذان مضبوطًا لكل صلاة.', notif_quiet_from: 'من', notif_quiet_to: 'إلى', notif_recap: 'حصيلة الأسبوع الخاصة (مساء الأحد)', recap_t: 'أسبوعك', recap_b: 'حصيلتك الخاصة لهذا الأسبوع جاهزة.', notif_types: 'التذكيرات حسب النوع', w_next: 'الصلاة القادمة', w_tasbih: 'التسبيح', w_dhikr: 'ذكر اليوم', w_none: 'لا يوجد محتوى معتمد بعد', w_suhur: 'نهاية السحور · الفجر', w_iftar: 'الإفطار · المغرب', ram_suhur_t: 'السحور · ينتهي {t}', ram_suhur_b: 'الفجر المحسوب: {f} · {p}', ram_iftar: 'الإفطار', ram_iftar_b: 'حان وقت المغرب.', ram_zakat_t: 'زكاة الفطر', ram_zakat_b: 'تذكير حدّدته؛ المبلغ كما أدخلته أنت أو مسجدك.', grat_t: 'امتنان المساء', grat_b: 'دوّن، إن شئت، حتى ثلاث نِعَم من يومك.', w_suhur_m: 'نهاية السحور · قبل الفجر بـ{n} دقيقة (هامشك)', sc_wird: 'ابدأ وردي', sc_tasbih: 'افتح التسبيح', offline_q: 'القرآن دون اتصال', offline_q_dl: 'تنزيل الترجمة للبحث دون اتصال', offline_q_ok: 'بحث دون اتصال: العربية والترجمة', offline_q_ar: 'بحث دون اتصال بالعربية؛ تُنزَّل الترجمة عند أول بحث.', verses: 'الآيات', qibla_calib: 'عايِر البوصلة: حرّك الهاتف على شكل 8 بعيدًا عن المعادن.', distance_mecca: 'المسافة إلى مكة',
  today: 'اليوم', next_prayer: 'الصلاة القادمة', in: 'بعد', now: 'الآن', past: 'مضت', upcoming: 'قادمة', current: 'الحالية',
  fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
  location: 'الموقع', method: 'طريقة الحساب', madhab: 'حساب وقت العصر', shafi: 'الجمهور (الشافعي، المالكي، الحنبلي)', hanafi: 'الحنفي',
  use_gps: 'استخدام موقعي', choose_city: 'اختيار مدينة', example_location: 'موقع افتراضي — اختر مدينتك',
  qibla_title: 'اتجاه القبلة', qibla_from_north: 'من الشمال الجغرافي', compass_live: 'البوصلة تعمل', compass_unavailable: 'البوصلة غير متاحة: استخدم الزاوية من الشمال.',
  last_position: 'آخر موقع معروف', distance_kaaba: 'المسافة إلى الكعبة',
  tasbih_title: 'التسبيح', tap_to_count: 'المس للعد', reset: 'إعادة', target: 'الهدف', save_session: 'حفظ الجلسة', history: 'السجل', no_history: 'لا توجد جلسات محفوظة.', cycle_done: 'تم بلوغ الهدف',
  dhikr_title: 'الأذكار', source: 'المصدر', no_content: 'لا يوجد محتوى معتمد بعد.', translation_pending: 'الترجمة بانتظار الاعتماد', translation_review: 'لم تتم مراجعة ترجمة الواجهة بعد من قِبل مراجع بشري: يُرجى الإبلاغ عن الأخطاء.',
  settings_title: 'الإعدادات', language: 'اللغة', hijri_offset: 'تعديل التاريخ الهجري (أيام)', audio: 'الصوت (الأذان)', play: 'تشغيل', pause: 'إيقاف مؤقت', audio_missing: 'الملف الصوتي غير متوفر: التشغيل معطّل.',
  sources_title: 'المصادر والمنهجية', ring: 'عدّادات بلوتوث متوافقة', simulation: 'محاكاة', config_missing: 'الإعداد ناقص', content_admin: 'سير عمل المحتوى', audit: 'تدقيق داخلي', reset_data: 'مسح البيانات المحلية',
  onboarding_welcome: 'مرحبًا بك في ذكرُ', onboarding_sub: 'الصلاة والقبلة والذكر — بهدوء، دون اتصال، دون إعلانات.', onb_locale_title: 'اللغة والمكان والمواقيت', onb_locale_sub: 'دقيقة لمواقيت صلاة ورمضان أدق، تُحسب على هذا الجهاز.', onb_method_hint: 'طريقة الحساب', onb_notif_title: 'تذكيرات مفيدة', onb_notif_sub: 'اختيارية. يمكن تغييرها لاحقًا من الإعدادات. لا يُرسل شيء إلى خادم.', onb_adhan: 'أذان عند وقت الصلاة', onb_adhan_value: 'إشعار عند دخول وقت الصلاة، محسوب هنا.', onb_fast: 'السحور والإفطار', onb_fast_value: 'في رمضان: تذكير قبل نهاية السحور (الفجر) وعند الإفطار (المغرب).', onb_enter_title: 'إلى التطبيق', onb_enter_sub: 'ادخل فورًا إلى الرئيسية أو القرآن أو الذكر.', onb_home: 'الرئيسية', onb_quran: 'القرآن', onb_dhikr: 'الذكر', onb_more_langs: 'لغات أخرى', continue: 'متابعة', start: 'ابدأ',
  offline_ready: 'يعمل دون اتصال', cancel: 'إلغاء', save: 'حفظ', close: 'إغلاق',
};

const deCH: Dict = Object.fromEntries(Object.entries(de).map(([k, v]) => [k, v.replace(/ß/g, 'ss')])) as Dict;

const itOnboarding: Partial<Dict> = {
  onb_locale_title: 'Lingua, luogo e orari',
  onb_locale_sub: 'Un minuto per orari di preghiera e di Ramadan precisi, calcolati su questo dispositivo.',
  onb_method_hint: 'Metodo di calcolo',
  onb_notif_title: 'Promemoria utili',
  onb_notif_sub: 'Facoltativi. Si cambia tutto dopo in Impostazioni. Nulla viene inviato a un server.',
  onb_adhan: 'Adhan all’ora della preghiera',
  onb_adhan_value: 'Una notifica quando arriva l’ora di una preghiera, calcolata qui.',
  onb_fast: 'Suhur e iftar',
  onb_fast_value: 'Durante il Ramadan: un promemoria prima della fine del suhur (Fajr) e all’iftar (Maghrib).',
  onb_enter_title: 'Si comincia',
  onb_enter_sub: 'Apra subito la Home, il Corano o il dhikr.',
  onb_home: 'Home',
  onb_quran: 'Corano',
  onb_dhikr: 'Dhikr',
  onb_more_langs: 'Altre lingue',
};

const fill = (d: Partial<Dict>): Dict => ({ ...fr, ...d });
export const DICTS: Record<Lang, Dict> = {
  fr, en, de, 'de-CH': deCH, ar,
  tr: fill(CHROME.tr), es: fill(CHROME.es), it: fill({ ...CHROME.it, ...itOnboarding }), pt: fill(CHROME.pt),
  id: fill(CHROME.id), ha: fill(CHROME.ha), sw: fill(CHROME.sw), ur: fill(CHROME.ur),
  fa: fill(CHROME.fa), ff: fill(CHROME.ff), wo: fill(CHROME.wo),
};
/** Arabe, ourdou et persan s'écrivent de droite à gauche. */
export const isRTL = (l: Lang) => l === 'ar' || l === 'ur' || l === 'fa';
export const isPending = (l: Lang) => !!LANGS.find((x) => x.code === l)?.pending;
export const isReview = (l: Lang) => !!LANGS.find((x) => x.code === l)?.review;
/** Traduction d'interface non relue : à signaler, jamais présentée comme relue. */
export const needsReview = isReview;
/** Langues proposées dans les sélecteurs : pulaar et wolof restent masqués (sauf la langue déjà choisie). */
export const pickableLangs = (current?: Lang) => LANGS.filter((l) => !l.pending || l.code === current);
/** Langues du lancement. Les 13 autres restent sous « Bêta — aidez-nous à relire ». */
export const LAUNCH_LANGS = ['fr', 'en', 'ar'] as const;
export const isLaunchLang = (l: string): l is (typeof LAUNCH_LANGS)[number] => l === 'fr' || l === 'en' || l === 'ar';
export const launchLangs = (current?: Lang) => pickableLangs(current).filter((l) => isLaunchLang(l.code));
export const betaLangs = (current?: Lang) => pickableLangs(current).filter((l) => !isLaunchLang(l.code));
/**
 * Langue réellement peinte à l’écran.
 * fr / en / ar : catalogue complet. de / de-CH : catalogue allemand, signalé non relu.
 * Les autres langues bêta n’ont pas de catalogue d’écran : l’interface reste en français,
 * pour qu’un même écran ne mélange pas deux langues. Le choix reste enregistré.
 */
export function uiLangOf(l: Lang): Lang {
  if (isLaunchLang(l) || l === 'de' || l === 'de-CH') return l;
  return 'fr';
}

/** Locale Intl pour les dates de l'interface. */
export const UI_LOCALE: Record<Lang, string> = {
  fr: 'fr-CH', en: 'en-GB', de: 'de-DE', 'de-CH': 'de-CH', ar: 'ar',
  tr: 'tr-TR', ur: 'ur', id: 'id-ID', fa: 'fa-IR', ha: 'ha', sw: 'sw',
  es: 'es-ES', it: 'it-IT', pt: 'pt-PT', ff: 'ff', wo: 'wo',
};

/**
 * Langue passée à `translationFor`. Le choix d’édition (Hamidullah, Pickthall, Muyassar, QuranEnc)
 * est dans `translationFor` / `quran-licenses.ts`. Le wolof n’a pas d’édition propre.
 * Une édition `todo` n’est pas une preuve de domaine public.
 */
export function quranEditionLang(lang: string): string {
  return lang;
}
