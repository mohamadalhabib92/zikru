import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Platform, ScrollView, Share, TextInput, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { computeAbjad } from '@/lib/abjad';
import { nameBare, nameCall, nameCallTr, type AllahName } from '@/lib/names';
import type { ZikrItem } from '@/lib/zikr';
import { usePremium } from '@/lib/premium';
import { useZikrs } from '@/lib/zikrs';
import { Ionicons, type IconName } from '@/ui/kit';
import { LMuted } from '@/ui/light';
import { useVisualEffects } from '@/ui/effects';
import { raisedShadow } from '@/ui/glass';
import { VerrePanel } from '@/ui/verre';
import { brand as b, glassHairline, glassSolidColor, isGlass, onColor } from '@/ui/theme';
import { uiLang, L } from '@/lib/l10n';
import { formatCount } from '@/lib/locale-format';

const SYSC = {
  get mashriqi() {
    return b.green;
  },
  get maghribi() {
    return b.goldDeep;
  },
};
export const fmt = (n: number) => formatCount(n, uiLang());

/** Bouton clair (thème crème). */
export function LBtn({ icon, label, onPress, active, color = b.green, solid, disabled }: { icon?: IconName; label: string; onPress: () => void; active?: boolean; color?: string; solid?: boolean; disabled?: boolean }) {
  const fg = solid ? onColor(color) : active ? color : b.ink; // passe 6 : encre choisie pour ≥ 4,5:1 (blanc sur vert sombre = 3,3)
  const glass = isGlass() && !solid;
  const fx = useVisualEffects();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={typeof label === "string" ? L(label) : label}
      accessibilityHint={typeof label === "string" ? L(label) : label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={disabled ? undefined : onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minHeight: 44,
        paddingHorizontal: 12,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: solid ? color : active ? color : glass ? glassHairline() : b.line,
        backgroundColor: solid ? color : active ? color + '18' : glass ? glassSolidColor() : b.paper,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        ...(glass && !fx.tv ? raisedShadow(!!pressed, fx.motion) : null),
      })}
    >
      {icon ? <Ionicons name={icon} size={16} color={solid ? '#fff' : active ? color : b.inkMuted} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

/** Valeur(s) abjad d’un texte arabe selon les préférences partagées. */
export function AbjadBadge({ ar, compact }: { ar: string; compact?: boolean }) {
  const { systems, opts } = useZikrs();
  const vals = systems.map((s) => ({ s, v: computeAbjad(ar, s, opts).total }));
  if (!vals.some((x) => x.v > 0)) return null;
  return (
    <View
      accessibilityLabel={`Abjad ${vals.map((x) => `${x.s} ${x.v}`).join(', ')}`}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        alignItems: 'center',
      }}
    >
      {!compact ? (
        <Text
          style={{
            color: b.inkMuted,
            fontSize: 11,
            fontWeight: '800',
            letterSpacing: 0.5,
          }}
        >
          ABJAD
        </Text>
      ) : null}
      {vals.map(({ s, v }) => (
        <View
          key={s}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 10,
            backgroundColor: SYSC[s] + '14',
            borderWidth: 1,
            borderColor: SYSC[s] + '40',
          }}
        >
          <Text style={{ color: SYSC[s], fontWeight: '900', fontSize: 13 }}>{fmt(v)}</Text>
          {systems.length > 1 ? <Text style={{ color: SYSC[s], fontSize: 10, fontWeight: '700' }}>{s === 'mashriqi' ? 'Mch' : 'Mgh'}</Text> : null}
        </View>
      ))}
    </View>
  );
}

export type DraftItem = Omit<ZikrItem, 'id'>;

/** Élément « Nom d’Allah » : récité « Yā Laṭīf », abjad calculé sur « Laṭīf ». */
export function nameItem(x: AllahName, reps: number): DraftItem {
  return {
    kind: 'name',
    ref: `Nom n° ${x.n}`,
    label: nameCallTr(x.tr),
    ar: nameCall(x.ar),
    abjadAr: nameBare(x.ar),
    tr: nameCallTr(x.tr),
    fr: x.fr,
    reps,
  };
}

export async function shareZikr(text: string, title: string): Promise<'shared' | 'copied' | 'fail'> {
  try {
    if (Platform.OS === 'web') {
      const nav = (
        globalThis as {
          navigator?: {
            share?: (d: { title: string; text: string }) => Promise<void>;
          };
        }
      ).navigator;
      if (nav?.share) {
        await nav.share({ title, text });
        return 'shared';
      }
      await Clipboard.setStringAsync(text);
      return 'copied';
    }
    await Share.share({ title, message: text });
    return 'shared';
  } catch {
    try {
      await Clipboard.setStringAsync(text);
      return 'copied';
    } catch {
      return 'fail';
    }
  }
}

/** Feuille « Ajouter à un zikr » : choisir une composition existante ou en créer une. */
export function AddToZikrSheet({ item, onClose }: { item: DraftItem | null; onClose: () => void }) {
  const { zikrs, addItem, create } = useZikrs();
  const premium = usePremium();
  const router = useRouter();
  const [name, setName] = useState('');
  const [done, setDone] = useState<string | null>(null);
  if (!item) return null;
  const close = () => {
    setDone(null);
    setName('');
    onClose();
  };
  const pick = (zid: string, zname: string) => {
    addItem(zid, item);
    setDone(zid + '|' + zname);
  };
  const [doneId, doneName] = done ? done.split('|') : [null, null];
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={L("Fermer")}
        accessibilityHint={L("Fermer")}
        onPress={close}
        style={{ minHeight: 44,
          flex: 1,
          backgroundColor: '#0008',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={() => {}}
          style={{
            width: '100%',
            maxWidth: 560,
            maxHeight: '80%',
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            overflow: 'hidden',
          }}
        >
          <VerrePanel radius={22} padding={18} style={{ maxHeight: '100%' }}>
          <Text style={{ color: b.ink, fontWeight: '800', fontSize: 18 }}>Ajouter à un zikr</Text>
          <LMuted style={{ marginTop: 2 }}>{`${L(item.label)} — × ${item.reps}`}</LMuted>
          {doneId ? (
            <View style={{ marginTop: 14, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="checkmark-circle" size={22} color={b.green} />
                <Text style={{ color: b.green, fontWeight: '800', flex: 1 }}>{L('Ajouté à « {n} »', { n: doneName })}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <LBtn
                  icon="create-outline"
                  label="Ouvrir la composition"
                  solid
                  onPress={() => {
                    close();
                    router.push({
                      pathname: '/zikrs/edit',
                      params: { id: doneId },
                    });
                  }}
                />
                <LBtn icon="arrow-back" label="Continuer" onPress={close} />
              </View>
            </View>
          ) : (
            <ScrollView style={{ marginTop: 12 }} keyboardShouldPersistTaps="handled">
              {zikrs.map((z) => (
                <Pressable
                  key={z.id}
                  accessibilityRole="button"
                  accessibilityLabel={L('Ajouter à {n}', { n: z.name })}
                  accessibilityHint={L('Ouvrir')}
                  onPress={() => pick(z.id, z.name)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: b.paper,
                    borderWidth: 1,
                    borderColor: b.line,
                    marginBottom: 8,
                    minHeight: 44,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <Ionicons name="albums-outline" size={20} color={b.green} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: b.ink, fontWeight: '800' }}>{z.name}</Text>
                    <LMuted style={{ fontSize: 12 }}>{L('Éléments : {n}', { n: z.items.length })}</LMuted>
                  </View>
                  <Ionicons name="add-circle" size={22} color={b.green} />
                </Pressable>
              ))}
              <Text
                style={{
                  color: b.inkMuted,
                  fontWeight: '800',
                  fontSize: 12,
                  marginTop: 6,
                  marginBottom: 6,
                }}
              >
                NOUVELLE COMPOSITION
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={L("Nom (ex. Wird du matin)")}
                  placeholderTextColor={b.inkMuted}
                  accessibilityLabel={L("Nom de la nouvelle composition")}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: b.line,
                    backgroundColor: b.paper,
                    paddingHorizontal: 12,
                    color: b.ink,
                  }}
                />
                <LBtn
                  icon="add"
                  label="Créer"
                  solid
                  onPress={() => {
                    if (!premium.ready) return;
                    if (!premium.canCreate) {
                      onClose();
                      router.push('/premium');
                      return;
                    }
                    const z = create(name.trim() || 'Mon zikr');
                    pick(z.id, z.name);
                  }}
                />
              </View>
            </ScrollView>
          )}
          </VerrePanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
