import { Platform, Pressable } from 'react-native';
import { Text } from '@/ui/Text';
import { Hub, type HubSection } from '@/components/Hub';
import { requestWebHelp } from '@/lib/web-keys';
import { useSettings } from '@/lib/settings';
import { brand as b } from '@/ui/theme';
import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { UI_STRINGS_DOWNLOAD, UI_STRINGS_DOWNLOAD_IT } from '@/lib/ui-strings-download';

registerUiStrings(UI_STRINGS_DOWNLOAD);
registerUiIt(UI_STRINGS_DOWNLOAD_IT);

/** Onglet « Plus » : outils, parcours, communauté, réglages. */
export default function More() {
  const { t: tr } = useSettings();
  const sections: HubSection[] = [
    {
      title: tr.tools,
      items: [
        { icon: 'compass', title: tr.qibla_title, sub: 'Boussole et distance à la Ka‘ba', href: '/qibla', color: b.teal },
        { icon: 'business', title: L('Localisateur de mosquées'), sub: L('Lieux de culte musulmans proches, d’après OpenStreetMap'), href: '/mosques', color: b.green },
        { icon: 'bluetooth', title: tr.ring, sub: 'Compteurs Bluetooth compatibles', href: '/ring', color: b.blue },
        { icon: 'calculator', title: 'Istikhraj', sub: 'Abjad, mashriqi et maghribi', href: '/abjad', color: b.goldDeep },
      ],
    },
    {
      title: tr.spiritual_path,
      items: [
        { icon: 'sunny', title: 'Adhkar du jour', sub: 'Matin, soir, après la prière, avant de dormir', href: '/adhkar', color: b.teal },
        { icon: 'leaf', title: 'Tariqa Tijaniyya', sub: 'Wird, wazifa, haylala', href: '/tijani', color: b.green },
        { icon: 'flag', title: 'Objectifs du jour', sub: 'Prières, wird, Coran, tasbih · privé', href: '/goals', color: b.green },
        { icon: 'trending-up', title: 'Mon parcours', sub: 'Niveaux, séries, statistiques', href: '/journey', color: b.wirdGreen },
        { icon: 'checkmark-done', title: 'Habitudes', sub: 'Suivi quotidien', href: '/habits', color: b.teal },
        { icon: 'calendar', title: 'Planificateur', sub: 'Tâches du jour', href: '/planner', color: b.indigo },
        { icon: 'chatbubbles', title: 'Bilal', sub: 'Compagnon de réflexion', href: '/bilal', color: b.purple },
      ],
    },
    {
      title: tr.community,
      items: [{ icon: 'people', title: tr.community, sub: 'Cercles, familles, dhikr en direct', href: '/community', color: b.violet }],
    },
    {
      title: tr.about,
      items: [
        { icon: 'information-circle-outline', title: tr.about, href: '/about', color: b.inkMuted },
        { icon: 'download-outline', title: L('Télécharger l’application'), sub: L('Web, iPhone, iPad, Apple Watch, Apple TV, macOS'), href: '/download', color: b.inkMuted },
        { icon: 'settings', title: tr.settings_title, sub: `${tr.appearance} · ${tr.language} · ${L('méthode')}`, href: '/settings', color: b.inkMuted },
        { icon: 'library', title: tr.sources_title, sub: 'Références et méthodologie', href: '/sources', color: b.inkMuted },
        { icon: 'musical-notes', title: L('Crédits et licences des sons'), sub: L('Adhans et récitations'), href: '/sound-credits', color: b.inkMuted },
      ],
    },
  ];
  return (
    <Hub
      title={tr.tab_more}
      eyebrow="Zikru"
      sections={sections}
      top={
        Platform.OS === 'web' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={L('Raccourcis clavier')} accessibilityHint={L('Raccourcis clavier')} onPress={() => requestWebHelp()} style={{ marginTop: 12, minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: b.green, fontWeight: '800' }}>{L('Raccourcis clavier')}</Text>
          </Pressable>
        ) : undefined
      }
    />
  );
}
