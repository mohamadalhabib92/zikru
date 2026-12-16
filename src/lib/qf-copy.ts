import { QF_LANGUAGE_DEFAULTS, QF_RECITERS, liveTranslations, translatorName } from './qf-catalog';
import { QF_ATTRIBUTION, QF_TERMS_UPDATED, QF_TERMS_URL } from './qf-policy';
import { storeRelease } from './release-content';

export function qfReadingBlurb(): string {
  return `Traductions et tafsir as-Sa‘di : ${QF_ATTRIBUTION} (conditions du ${QF_TERMS_UPDATED}). Rien n’est vendu à part : la lecture et l’écoute des 114 sourates restent gratuites. Le texte est demandé au relais, gardé sur l’appareil, et rafraîchi si la dernière synchro a plus de 7 jours. Hors ligne, le cache reste affiché. ${QF_TERMS_URL}`;
}

export function qfAudioBlurb(): string {
  return `Récitations verset par verset, jamais incluses dans l’app : ${QF_RECITERS.map((r) => `${r.name} (${r.style})`).join(', ')}. Audio diffusé depuis les hôtes renvoyés par ${QF_ATTRIBUTION}, ou copie privée supprimable. Le texte affiché reste celui de Hafs (Tanzil).`;
}

export function qfTranslationBlurb(release = storeRelease()): string {
  const rows = QF_LANGUAGE_DEFAULTS.filter((x) => !(release && x.pending));
  return `Traductions (défaut par langue, liste vivante en plus quand le relais répond) : ${rows.map((x) => `${x.label} — ${x.id ? translatorName(x.id, x.translator) : x.translator}${x.pending ? ' (droits de tiers en attente)' : ''}`).join(' ; ')}.`;
}

export function devOnlySourcesBlurb(): string {
  return 'Hors App Store seulement : QuranEnc (pulaar, permission en attente), anciens miroirs de développement. Le wolof n’a pas de traduction acceptable.';
}

export function qfCatalogBlurb(): string {
  const n = liveTranslations().length;
  return n ? `Catalogue Quran Foundation chargé : ${n} traductions.` : 'Le catalogue complet est chargé au lancement via le relais, au plus tous les 7 jours.';
}
