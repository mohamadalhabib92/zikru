import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/ui/Text';
import { BEScreen, Panel } from '@/components/bien-etre/common';
import { ShareCardSheet } from '@/components/share/ShareCardSheet';
import { iftarCardDraft } from '@/lib/iftar-card';
import { useRamadan } from '@/lib/ramadan-store';
import { suhurEnd } from '@/lib/ramadan';
import { Button, Field } from '@/ui/kit';
import { useHm, usePrayerDays } from '@/components/ramadan/common';
import { Arabic } from '@/ui/light';
import { arLang } from '@/ui/ar-lang';
import { alpha, brand as b, isDark } from '@/ui/theme';
import { L } from '@/lib/l10n';

/** Carte « Ramadan Mubarak » : sobre, géométrique, sans image figurative. Aucun texte religieux ajouté ; un message personnel optionnel. */
export default function Carte() {
  const { prefs, st } = useRamadan();
  const [line, setLine] = useState('');
  const [open, setOpen] = useState(false);
  const { today } = usePrayerDays(60_000);
  const hm = useHm();
  const fajr = today.find((r) => r.key === 'fajr')?.time;
  const maghrib = today.find((r) => r.key === 'maghrib')?.time;
  const yearLine = L('Ramadan {y} de l’Hégire', { y: st.year });
  const draft = iftarCardDraft({
    year: st.year,
    day: st.phase === 'during' ? st.day : null,
    iftarTime: maghrib ? hm(maghrib) : undefined,
    suhurTime: fajr ? hm(suhurEnd(fajr, prefs.imsakMin)) : undefined,
    personal: line.trim() || undefined,
  });
  return (
    <BEScreen title="Carte Ramadan Mubarak" sub="Une carte sobre à partager. Créée sur votre appareil.">
      <View
        accessible
        accessibilityLabel={L('Aperçu de la carte : Ramadan Mubarak, {y}', { y: yearLine })}
        style={{ aspectRatio: 1, borderRadius: 18, borderWidth: 3, borderColor: b.gold, backgroundColor: isDark() ? '#0B1512' : '#FAF6EC', padding: 10 }}>
        <View style={{ flex: 1, borderWidth: 1, borderColor: alpha(b.gold, 0.7), borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 }}>
          <View style={{ flexDirection: 'row', gap: 14, opacity: 0.6 }} importantForAccessibility="no-hide-descendants">
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ width: 10, height: 10, borderWidth: 1.5, borderColor: b.gold, transform: [{ rotate: '45deg' }] }} />
            ))}
          </View>
          <Arabic size={44} style={{ textAlign: 'center', lineHeight: 80 }}>
            <Text {...arLang}>رمضان مبارك</Text>
          </Arabic>
          <Text style={{ color: b.gold, fontSize: 24, fontWeight: '700' }}>
            Ramadan Mubarak
          </Text>
          <Text style={{ color: b.inkMuted }}>{yearLine}</Text>
          {line.trim() ? <Text style={{ color: b.ink, textAlign: 'center' }}>{line.trim()}</Text> : null}
          <Text style={{ color: b.gold, fontWeight: '800', marginTop: 8 }}>
            Zikru
          </Text>
        </View>
      </View>
      <Panel>
        <Field label="Message personnel (facultatif)" value={line} onChangeText={(v) => setLine(v.slice(0, 48))} maxLength={48} />
        <Button title="Partager l’image" icon="image-outline" onPress={() => setOpen(true)} />
      </Panel>
      <ShareCardSheet visible={open} draft={draft} onClose={() => setOpen(false)} />
    </BEScreen>
  );
}
