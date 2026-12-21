import { useState } from 'react';
import { Switch, useWindowDimensions, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { NURANI_LETTERS, NURANI_MNEMONIC } from '@/lib/nuraniyya';
import { Text } from '@/ui/Text';
import { readerPrefs, type ReaderPrefs } from '@/lib/quran-store';
import { mushafSpreadAvailable, scaledReaderPx } from '@/lib/reader-scale';
import { listedReciters } from '@/lib/recitation';
import { useSettings } from '@/lib/settings';
import { quranEditionLang } from '@/lib/i18n';
import { translationChoices } from '@/lib/qf-catalog';
import { useShared } from '@/lib/shared-state';
import { fonts } from '@/ui/theme';
import { THEMES, type Pal } from './palette';
import { QChoice, QLabel, QStepper, Sheet } from './Sheet';
import { NuraniText } from './NuraniText';
import { editionFetchAllowed } from '@/lib/release-content';
import { L } from '@/lib/l10n';
import { arLang } from '@/ui/ar-lang';

import { RATES } from './rates';
export { RATES };
const SAMPLE = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ۝٢';
const SAMPLE_MUQ = 'الٓمٓ ۝١'; // 2:1 (Tanzil uthmani)

function Row({ label, value, onChange, pal, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; pal: Pal; hint?: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} aria-checked={value} accessibilityLabel={typeof label === "string" ? L(label) : label} accessibilityHint={typeof label === "string" ? L(label) : label} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: pal.ink, fontWeight: '600', fontSize: 15 }}>{label}</Text>
        {hint ? <Text style={{ color: pal.muted, fontSize: 12 }}>{hint}</Text> : null}
      </View>
      <Switch accessible={false} importantForAccessibility="no" value={value} onValueChange={onChange} trackColor={{ true: pal.accent, false: pal.line }} />
    </Pressable>
  );
}

/** Réglages d’affichage et de récitation du lecteur. */
export function ReaderSettings({ visible, onClose, pal }: { visible: boolean; onClose: () => void; pal: Pal }) {
  const [p, set] = useShared(readerPrefs);
  const { s } = useSettings();
  const router = useRouter();
  const patch = (x: Partial<ReaderPrefs>) => set((o) => ({ ...o, ...x }));
  const [info, setInfo] = useState(false);
  const reciters = listedReciters();
  const warsh = reciters.find((r) => r.id === p.reciter)?.riwaya === 'Warsh';
  const choices = translationChoices(quranEditionLang(s.lang));
  const { width, height } = useWindowDimensions();
  const previewAr = scaledReaderPx(p.arSize, width, height);
  const previewTr = scaledReaderPx(p.trSize, width, height);
  const spreadOk = mushafSpreadAvailable(width, height);
  return (
    <Sheet visible={visible} onClose={onClose} title="Affichage et récitation" pal={pal}>
      <View style={{ backgroundColor: pal.card, borderRadius: 16, borderWidth: 1, borderColor: pal.line, padding: 14 }}>
        <Text {...arLang} style={{ color: pal.ink, fontFamily: fonts.quran, fontSize: previewAr, lineHeight: Math.round(previewAr * p.lineH), textAlign: 'right', writingDirection: 'rtl' }}>
          <NuraniText text={SAMPLE_MUQ} surah={2} ayah={1} nurani={p.nurani} muqattaat={p.muqattaat} gold={pal.gold} ink={pal.ink} />{' '}
          <NuraniText text={SAMPLE} surah={1} ayah={2} nurani={p.nurani} muqattaat={false} gold={pal.gold} ink={pal.ink} />
        </Text>
        {p.showTr ? <Text style={{ color: pal.muted, fontSize: previewTr, lineHeight: Math.round(previewTr * 1.5) }}>Louange à Allah, Seigneur de l’univers.</Text> : null}
      </View>
      <QLabel pal={pal}>THÈME DE LECTURE</QLabel>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {THEMES.map((t) => (
          <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={L('Thème {t}', { t: L(t.label) })} accessibilityHint={L('Thème {t}', { t: L(t.label) })} accessibilityState={{ selected: p.theme === t.id }} onPress={() => patch({ theme: t.id })} style={{ minHeight: 44, flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.swatch, borderWidth: p.theme === t.id ? 3 : 1, borderColor: p.theme === t.id ? pal.accent : pal.line, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.id === 'night' ? '#E6E1D3' : '#3A2E1C', fontWeight: '800' }}>{t.id === 'auto' ? 'A' : 'ع'}</Text>
            </View>
            <Text style={{ color: p.theme === t.id ? pal.accent : pal.muted, fontSize: 12, fontWeight: '700' }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      <QLabel pal={pal}>TAILLE DU TEXTE</QLabel>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: pal.ink, flex: 1 }}>Arabe</Text>
          <QStepper label="Taille de l’arabe" value={p.arSize} min={20} max={52} step={2} onChange={(v) => patch({ arSize: v })} pal={pal} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: pal.ink, flex: 1 }}>Traduction</Text>
          <QStepper label="Taille de la traduction" value={p.trSize} min={12} max={24} onChange={(v) => patch({ trSize: v })} pal={pal} />
        </View>
      </View>
      <QLabel pal={pal}>INTERLIGNE</QLabel>
      <QChoice options={[{ label: 'Serré', value: 1.8 }, { label: 'Normal', value: 2.1 }, { label: 'Aéré', value: 2.5 }]} value={p.lineH} onChange={(v) => patch({ lineH: v })} pal={pal} />
      {spreadOk ? (
        <>
          <QLabel pal={pal}>{L('Mushaf grand écran')}</QLabel>
          <QChoice
            options={[
              { label: L('Une page'), value: 0 },
              { label: L('Deux pages'), value: 1 },
            ]}
            value={p.mushafSpread ? 1 : 0}
            onChange={(v) => patch({ mushafSpread: v === 1 })}
            pal={pal}
          />
        </>
      ) : null}
      <QLabel pal={pal}>AFFICHAGE</QLabel>
      <Row label="Traduction" value={p.showTr} onChange={(v) => patch({ showTr: v })} pal={pal} />
      {editionFetchAllowed('en.transliteration') ? <Row label="Translittération" value={p.showTl} onChange={(v) => patch({ showTl: v })} pal={pal} hint="Lecture phonétique latine (aide, pas un substitut à l’arabe)" /> : null}
      <Row label="Écran toujours allumé" value={p.keepAwake} onChange={(v) => patch({ keepAwake: v })} pal={pal} hint="Pendant la lecture uniquement" />
      <Row label="Suivre la récitation" value={p.follow} onChange={(v) => patch({ follow: v })} pal={pal} hint="Défile jusqu’au verset récité" />
      <Row label="Lettres lumineuses" value={p.nurani} onChange={(v) => patch({ nurani: v })} pal={pal} hint="Les 14 lettres des ouvertures de sourates, en doré discret" />
      <Row label="Lettres isolées d’ouverture" value={p.muqattaat} onChange={(v) => patch({ muqattaat: v })} pal={pal} hint="Souligne les lettres isolées (Alif Lām Mīm…) au début de 29 sourates" />
      {p.nurani || p.muqattaat ? (
        <Pressable accessibilityRole="button" accessibilityLabel={info ? 'Masquer la fiche' : 'En savoir plus sur les lettres lumineuses'} accessibilityHint={info ? 'Masquer la fiche' : 'En savoir plus sur les lettres lumineuses'} onPress={() => setInfo((x) => !x)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: pal.accent, fontWeight: '700' }}>{info ? 'Masquer la fiche' : 'En savoir plus sur les lettres lumineuses'}</Text>
        </Pressable>
      ) : null}
      {info && (p.nurani || p.muqattaat) ? <NuraniInfo pal={pal} /> : null}
      {p.warshNotice ? <Text style={{ color: pal.gold, fontSize: 13, marginTop: 8 }}>{L('Votre récitateur Warsh n’est plus dans cette version. La lecture continue avec Mishary Alafasy. Les fichiers déjà téléchargés restent sur l’appareil.')}</Text> : null}
      {p.warshNotice ? <Pressable accessibilityRole="button" accessibilityLabel={L('J’ai compris')} accessibilityHint={L('J’ai compris')} onPress={() => patch({ warshNotice: false })} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: pal.accent, fontWeight: '700' }}>{L('J’ai compris')}</Text></Pressable> : null}
      {choices.length > 1 ? (
        <>
          <QLabel pal={pal}>{L('Traduction')}</QLabel>
          <View style={{ gap: 6 }}>
            {choices.map((c) => (
              <Pressable key={c.id} accessibilityRole="radio" accessibilityLabel={c.label} accessibilityHint={c.label} accessibilityState={{ checked: (p.translationId ?? choices[0].id) === c.id }} onPress={() => patch({ translationId: c.id })} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: pal.ink, fontWeight: '600' }}>{c.pending ? `${c.label} · ${L('droits de tiers en attente')}` : c.label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      <QLabel pal={pal}>RÉCITATEUR</QLabel>
      <View style={{ gap: 6 }}>
        {reciters.map((r) => (
          <Pressable key={r.id} accessibilityRole="radio" accessibilityLabel={r.name} accessibilityHint={r.name} accessibilityState={{ checked: p.reciter === r.id }} aria-checked={p.reciter === r.id} onPress={() => patch({ reciter: r.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: p.reciter === r.id ? pal.accent : pal.line, backgroundColor: pal.card }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: p.reciter === r.id ? pal.accent : pal.muted, alignItems: 'center', justifyContent: 'center' }}>
              {p.reciter === r.id ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: pal.accent }} /> : null}
            </View>
            <Text style={{ color: pal.ink, fontWeight: '600', flex: 1 }}>{r.name}</Text>
            <Text style={{ color: r.riwaya === 'Warsh' ? pal.gold : pal.muted, fontSize: 12, fontWeight: '700' }}>{`${r.style} · ${r.riwaya}`}</Text>
          </Pressable>
        ))}
      </View>
      {warsh ? <Text style={{ color: pal.gold, fontSize: 12, marginTop: 8 }}>Récitation selon la riwaya de Warsh ‘an Nafi‘ ; le texte affiché reste celui de Hafs ‘an ‘Asim (pas de texte Warsh sous licence libre disponible).</Text> : null}
      <QLabel pal={pal}>{L('Mode de lecture')}</QLabel>
      <QChoice
        options={[
          { label: L('Lecture normale'), value: 'normal' as const },
          { label: L('Lecture méditative'), value: 'meditative' as const },
        ]}
        value={p.readingMode}
        onChange={(v) => patch({ readingMode: v })}
        pal={pal}
      />
      <Text style={{ color: pal.muted, fontSize: 12, marginTop: 8 }}>{L('Lecture normale enchaîne les versets. Lecture méditative attend 5 secondes à la fin de chaque verset, puis continue. Une pause ou un arrêt annule cette attente. Le fichier unique d’al-Kahf n’a pas de découpage verset par verset : ce mode n’y est pas disponible.')}</Text>
      <QLabel pal={pal}>VITESSE</QLabel>
      <QChoice options={RATES.map((r) => ({ label: `×${r}`, value: r }))} value={p.rate} onChange={(v) => patch({ rate: v })} pal={pal} />
      <Row label="Lecture continue" value={p.autoNext} onChange={(v) => patch({ autoNext: v })} pal={pal} hint="Enchaîne la sourate suivante (le juz’ suivant dans le Mushaf)" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Téléchargements audio (hors ligne)" accessibilityHint="Téléchargements audio (hors ligne)"
        onPress={() => {
          onClose();
          router.push('/quran/downloads');
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}
      >
        <Ionicons name="cloud-download-outline" size={20} color={pal.accent} />
        <Text style={{ color: pal.accent, fontWeight: '600', fontSize: 15, flex: 1 }}>Téléchargements audio (hors ligne)</Text>
        <Ionicons name="chevron-forward" size={18} color={pal.muted} />
      </Pressable>
      <Text style={{ color: pal.muted, fontSize: 11, marginTop: 14 }}>Audio diffusé verset par verset depuis EveryAyah.com (secours : Islamic Network). Rien n’est intégré à l’app.</Text>
    </Sheet>
  );
}

/**
 * Fiche d’information sobre et sourcée. Aucune vertu n’est attribuée à ces lettres : on s’en tient aux faits
 * (définition, nombre, formule mnémotechnique) et à l’avis le plus répandu chez les exégètes.
 */
function NuraniInfo({ pal }: { pal: Pal }) {
  return (
    <View style={{ backgroundColor: pal.card, borderRadius: 14, borderWidth: 1, borderColor: pal.line, padding: 12, gap: 6, marginTop: 4 }}>
      <Text {...arLang} style={{ color: pal.gold, fontFamily: fonts.quran, fontSize: 24, lineHeight: 48, textAlign: 'center', writingDirection: 'rtl' }}>{NURANI_LETTERS.join(' ')}</Text>
      <Text style={{ color: pal.ink, fontSize: 13, lineHeight: 19 }}>Vingt-neuf sourates s’ouvrent par des lettres isolées (al-ḥurūf al-muqaṭṭaʿa), comme Alif Lām Mīm. Sans les répétitions, elles se ramènent à 14 lettres, soit la moitié de l’alphabet ; on les appelle souvent « lettres lumineuses » (al-ḥurūf an-nūrāniyya).</Text>
      <Text style={{ color: pal.ink, fontSize: 13, lineHeight: 19 }}>Formule mnémotechnique traditionnelle :</Text>
      <Text {...arLang} style={{ color: pal.ink, fontFamily: fonts.quran, fontSize: 20, lineHeight: 42, textAlign: 'center', writingDirection: 'rtl' }}>{NURANI_MNEMONIC}</Text>
      <Text style={{ color: pal.ink, fontSize: 13, lineHeight: 19 }}>Leur sens exact : « Allah en connaît mieux le sens » est l’avis rapporté de nombreux savants. Az-Zamakhsharī (al-Kashshāf) et Ibn Kathīr (Tafsīr, début de la sourate al-Baqara) relèvent qu’elles regroupent la moitié des lettres et y voient un signe de l’inimitabilité du Coran, composé de ces mêmes lettres.</Text>
      <Text style={{ color: pal.muted, fontSize: 12, lineHeight: 17 }}>Affichage : alif sous toutes ses formes (ا ٱ آ أ إ) et ى comptent ; ء ؤ ئ et ة ne comptent pas. Le texte coranique n’est pas modifié, seule la couleur change.</Text>
    </View>
  );
}
