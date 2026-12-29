/**
 * Carte iftar : le du‘a vient du catalogue sourcé (`duas.ts`, id `iftar`).
 * Le sens anglais est celui déjà marqué « à relire » par `duaView`. Aucun texte n’est inventé.
 */
import { shownDuas } from './content-meta';
import { duaView } from './i18n-content';
import type { ShareCardDraft } from './share-card';

export function iftarCardDraft(input: {
  year?: number;
  day?: number | null;
  iftarTime?: string;
  suhurTime?: string;
  personal?: string;
}): ShareCardDraft {
  const d = shownDuas().find((x) => x.id === 'iftar');
  const en = d ? duaView(d, 'en') : undefined;
  return {
    kind: 'iftar',
    arabic: d?.ar ?? '',
    transliteration: d?.tr,
    meaning: { fr: d?.fr, en: en?.meaning },
    source: d?.ref,
    toReview: { en: !!en?.toReview },
    ramadanYear: input.year,
    ramadanDay: input.day && input.day > 0 ? input.day : undefined,
    iftarTime: input.iftarTime,
    suhurTime: input.suhurTime,
    personal: input.personal,
  };
}
