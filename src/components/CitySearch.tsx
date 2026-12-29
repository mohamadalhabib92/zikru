import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/ui/Text';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import type { CityHit } from '@/lib/cities-catalog';
import { Field } from '@/ui/kit';
import { brand as b } from '@/ui/theme';
import { L } from '@/lib/l10n';

/** Recherche hors ligne. Le catalogue n’est chargé qu’à l’ouverture de ce bloc. */
export function CitySearch({ onPick }: { onPick: (city: CityHit) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<CityHit[]>([]);
  useEffect(() => {
    let alive = true;
    void import('@/lib/cities-catalog').then((m) => {
      if (alive) setHits(m.searchCities(q));
    });
    return () => {
      alive = false;
    };
  }, [q]);
  return (
    <View style={{ gap: 8 }}>
      <Field label={L('Rechercher une ville')} value={q} onChangeText={setQ} placeholder={L('Ville ou pays')} />
      {hits.map((c) => (
        <Pressable
          key={c.label + c.tz}
          accessibilityRole="button"
          accessibilityLabel={`${c.label}, ${c.tz}`}
          onPress={() => onPick(c)}
          style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: b.paper }}
        >
          <Text style={{ color: b.ink, fontWeight: '700' }}>{c.label}</Text>
          <Text style={{ color: b.inkMuted, fontSize: 12 }}>{c.tz}</Text>
        </Pressable>
      ))}
    </View>
  );
}
