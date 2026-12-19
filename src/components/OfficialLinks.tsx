import { Linking } from 'react-native';
import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { SHOP_URL, TIKTOK_URL, ZIKRU_YOUTUBE_URL } from '@/lib/legal-links';
import { UI_STRINGS_OFFICIAL, UI_STRINGS_OFFICIAL_IT } from '@/lib/ui-strings-official';
import { Button, Card, H2 } from '@/ui/kit';

registerUiStrings(UI_STRINGS_OFFICIAL);
registerUiIt(UI_STRINGS_OFFICIAL_IT);

function youtubeHref(): string | null {
  const url = ZIKRU_YOUTUBE_URL;
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return trimmed ? trimmed : null;
}

/** Liens officiels vérifiés : site, TikTok, et YouTube si l’URL est renseignée. */
export function OfficialLinks() {
  const youtube = youtubeHref();
  return (
    <>
      <H2>{L('Liens officiels')}</H2>
      <Card>
        <Button title={L('Site et boutique Zikru')} icon="globe-outline" variant="secondary" onPress={() => void Linking.openURL(SHOP_URL)} />
        <Button title={L('TikTok Zikru')} icon="logo-tiktok" variant="secondary" onPress={() => void Linking.openURL(TIKTOK_URL)} />
        {youtube ? <Button title={L('YouTube Zikru')} icon="logo-youtube" variant="secondary" onPress={() => void Linking.openURL(youtube)} /> : null}
      </Card>
    </>
  );
}
