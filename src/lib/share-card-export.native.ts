/**
 * iPhone / iPad : PNG écrit dans le cache (expo-file-system, déjà lié) puis feuille
 * de partage du système (WhatsApp, Instagram, TikTok, Enregistrer l’image).
 * Android : la feuille `Share` de React Native n’accepte que du texte — repli texte.
 * tvOS : pas de feuille d’image. Aucun module natif ajouté (le build EAS tvOS reste intact).
 */
import { Directory, File, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';
import { shareCardPlainText, type ShareCardModel } from './share-card';

export type ShareImageResult = 'shared' | 'downloaded' | 'cancelled' | 'text' | 'unsupported';

/** Image seulement là où la feuille système accepte un fichier (iOS, pas la télé). */
export const shareCardImageSupported = Platform.OS === 'ios' && Platform.isTV !== true;

export async function shareShareCard(model: ShareCardModel, pngBase64?: string | null): Promise<ShareImageResult> {
  if (!shareCardImageSupported) return shareText(model);
  const clean = (pngBase64 ?? '').replace(/^data:image\/\w+;base64,/, '').replace(/\s/g, '');
  if (!clean) return shareText(model);
  try {
    const dir = new Directory(Paths.cache, 'share-cards');
    if (!dir.exists) dir.create();
    const file = new File(dir, `zikru-${model.kind}-${Date.now()}.png`);
    if (!file.exists) file.create();
    await file.write(clean, { encoding: 'base64' });
    const result = await Share.share({ url: file.uri, title: 'Zikru' });
    if (result.action === Share.dismissedAction) return 'cancelled';
    return 'shared';
  } catch (e) {
    const msg = (e as Error)?.message ?? '';
    if (/cancel|dismiss|did not share/i.test(msg)) return 'cancelled';
    return shareText(model);
  }
}

async function shareText(model: ShareCardModel): Promise<ShareImageResult> {
  try {
    const result = await Share.share({ message: shareCardPlainText(model), title: 'Zikru' });
    if (result.action === Share.dismissedAction) return 'cancelled';
    return 'text';
  } catch (e) {
    const msg = (e as Error)?.message ?? '';
    if (/cancel|dismiss|did not share/i.test(msg)) return 'cancelled';
    return 'unsupported';
  }
}
