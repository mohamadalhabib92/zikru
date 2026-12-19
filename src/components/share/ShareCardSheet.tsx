import { useRef, useState } from 'react';
import { Modal, Platform, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { L, registerUiStrings, useUiLang } from '@/lib/l10n';
import { buildShareCard, cardLangOf, shareCardPlainText, SHARE_CARD_H, SHARE_CARD_W, type ShareCardDraft, type ShareCardLang } from '@/lib/share-card';
import { shareCardImageSupported, shareShareCard, type ShareImageResult } from '@/lib/share-card-export';
import { Ionicons } from '@/ui/kit';
import { isDark } from '@/ui/theme';
import { ShareCardSvg, type CaptureSvg } from './ShareCardSvg';

registerUiStrings({
  'Langue de la carte': ['Card language', 'لغة البطاقة', 'Sprache der Karte'],
  'Aperçu de la carte': ['Card preview', 'معاينة البطاقة', 'Kartenvorschau'],
  'Carte partagée.': ['Card shared.', 'تمت مشاركة البطاقة.', 'Karte geteilt.'],
  'Image enregistrée.': ['Image saved.', 'تم حفظ الصورة.', 'Bild gespeichert.'],
  'Partage du texte : l’image n’est pas disponible sur cet écran.': [
    'Text shared: the image is not available on this screen.',
    'تمت مشاركة النص: الصورة غير متاحة على هذه الشاشة.',
    'Text geteilt: Das Bild ist auf diesem Bildschirm nicht verfügbar.',
  ],
  'Créée sur cet appareil. Le filigrane reste en bas.': ['Created on this device. The mark stays at the bottom.', 'تُنشأ على هذا الجهاز. تبقى العلامة في الأسفل.', 'Auf diesem Gerät erstellt. Das Zeichen bleibt unten.'],
});

const LANGS: ShareCardLang[] = ['fr', 'en', 'ar'];
const LANG_LABEL: Record<ShareCardLang, string> = { fr: 'FR', en: 'EN', ar: 'AR' };

function messageFor(r: ShareImageResult): string | null {
  if (r === 'shared') return 'Carte partagée.';
  if (r === 'downloaded') return 'Image enregistrée.';
  if (r === 'text') return 'Partage du texte : l’image n’est pas disponible sur cet écran.';
  return null;
}

async function capturePng(svg: CaptureSvg | null): Promise<string> {
  if (!svg?.toDataURL) throw new Error('capture');
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 5000);
    try {
      svg.toDataURL(
        (data) => {
          clearTimeout(timer);
          const raw = String(data ?? '').trim();
          if (!raw) reject(new Error('empty'));
          else resolve(raw);
        },
        { width: SHARE_CARD_W, height: SHARE_CARD_H },
      );
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

/** Aperçu 9:16 et envoi vers la feuille de partage. La langue de la carte est indépendante de l’interface. */
export function ShareCardSheet({ visible, draft, onClose }: { visible: boolean; draft: ShareCardDraft | null; onClose: () => void }) {
  const ui = useUiLang();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const [lang, setLang] = useState<ShareCardLang>(() => cardLangOf(ui));
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<CaptureSvg>(null);
  const dark = isDark();
  const [opened, setOpened] = useState({ visible, ui, draft });
  if (visible !== opened.visible || (visible && (opened.ui !== ui || opened.draft !== draft))) {
    setOpened({ visible, ui, draft });
    if (visible) {
      setLang(cardLangOf(ui));
      setStatus(null);
    }
  }
  if (!visible || !draft) return null;
  const model = buildShareCard(draft, lang, dark);
  const maxW = Math.min(winW - 36, 420);
  const maxH = Math.min(Math.round(winH * 0.52), 640);
  const scale = Math.min(maxW / SHARE_CARD_W, maxH / SHARE_CARD_H);
  const previewW = Math.round(SHARE_CARD_W * scale);
  const previewH = Math.round(SHARE_CARD_H * scale);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      let png: string | null = null;
      if (shareCardImageSupported && Platform.OS !== 'web') {
        png = await capturePng(svgRef.current);
      }
      let result = await shareShareCard(model, png);
      if (result === 'unsupported') {
        try {
          await Share.share({ message: shareCardPlainText(model), title: 'Zikru' });
          result = 'text';
        } catch {
          result = 'unsupported';
        }
      }
      setStatus(messageFor(result));
    } catch {
      try {
        await Share.share({ message: shareCardPlainText(model), title: 'Zikru' });
        setStatus(messageFor('text'));
      } catch {
        setStatus(null);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#0009', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: dark ? '#121D19' : '#F7F4EE', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 16), maxHeight: '94%' }}>
          <View style={{ alignItems: 'center', paddingTop: 8 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: dark ? '#3A4A44' : '#D9D3C7' }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 8 }}>
            <Text style={{ flex: 1, color: dark ? '#ECE7DC' : '#15211C', fontWeight: '800', fontSize: 18 }} accessibilityRole="header">
              Partager en image
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={L('Fermer')} accessibilityHint={L('Fermer')} onPress={onClose} hitSlop={8} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={22} color={dark ? '#ECE7DC' : '#15211C'} />
            </Pressable>
          </View>
          <View style={{ alignItems: 'center', paddingVertical: 8 }}>
            <View
              accessible
              accessibilityLabel={L('Aperçu de la carte')}
              style={{ width: previewW, height: previewH, overflow: 'hidden', borderRadius: 16 }}
            >
              <View style={{ width: SHARE_CARD_W, height: SHARE_CARD_H, transformOrigin: 'top left', transform: [{ scale }] }}>
                <ShareCardSvg model={model} />
              </View>
            </View>
          </View>
          {shareCardImageSupported && Platform.OS !== 'web' ? (
            <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" collapsable={false} style={{ position: 'absolute', left: -SHARE_CARD_W - 40, top: 0, width: SHARE_CARD_W, height: SHARE_CARD_H }}>
              <ShareCardSvg ref={svgRef} model={model} />
            </View>
          ) : null}
          <View style={{ paddingHorizontal: 18, gap: 10 }}>
            <Text style={{ color: dark ? '#A0AEA7' : '#5C6A63', fontSize: 13, fontWeight: '700' }}>Langue de la carte</Text>
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="tablist">
              {LANGS.map((code) => {
                const on = code === lang;
                return (
                  <Pressable
                    key={code}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={code === 'fr' ? 'Français' : code === 'en' ? 'English' : 'العربية'}
                    accessibilityHint={L('Ouvrir')}
                    onPress={() => setLang(code)}
                    style={{
                      minWidth: 64,
                      minHeight: 44,
                      paddingHorizontal: 16,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: on ? '#0E6B4F' : dark ? '#24352E' : '#E5DFD3',
                      backgroundColor: on ? '#0E6B4F' : 'transparent',
                    }}
                  >
                    <Text style={{ color: on ? '#FFFFFF' : dark ? '#ECE7DC' : '#15211C', fontWeight: '800' }}>{LANG_LABEL[code]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={L('Partager en image')}
              accessibilityHint={L('Partager en image')}
              accessibilityState={{ disabled: busy }}
              onPress={() => void share()}
              style={{ minHeight: 48, borderRadius: 16, backgroundColor: '#0E6B4F', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: busy ? 0.6 : 1 }}
            >
              <Ionicons name="share-outline" size={18} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Partager en image</Text>
            </Pressable>
            <Text style={{ color: dark ? '#A0AEA7' : '#5C6A63', fontSize: 12, textAlign: 'center' }}>Créée sur cet appareil. Le filigrane reste en bas.</Text>
            {status ? <Text style={{ color: '#0E6B4F', fontWeight: '700', textAlign: 'center' }}>{status}</Text> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
