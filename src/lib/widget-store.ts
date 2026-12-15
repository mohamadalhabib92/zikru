import { DEFAULT_WIDGET_PREFS, normalizeWidgetPrefs, type WidgetPrefs } from './widget-data';
import { shared } from './shared-state';

/** Préférences des widgets : activités en direct (opt-in, désactivées par défaut) et libellés Ramadan de l’activité prière. Local uniquement. */
export const widgetPrefs = shared<WidgetPrefs>('widget-prefs', DEFAULT_WIDGET_PREFS, (v) => normalizeWidgetPrefs(v));
