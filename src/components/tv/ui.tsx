import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ElementRef, type ReactNode } from 'react';
import * as ReactNative from 'react-native';
import { tvFrame } from '@/lib/tv-frame';
import { usePremium } from '@/lib/premium';
import { useFeatureFlags } from '@/lib/use-premium';
import { TV_FEATURES, tvFeatureAllowed, tvPremiumActive, type TvFeatureId } from '@/lib/tv';
import {
  TV_CARD_BG,
  TV_FOCUS_INK,
  TV_ON_CARD,
  TV_ON_CARD_MUTED,
  TV_BUTTON_HINT_SIZE,
  TV_BUTTON_LABEL_SIZE,
  TV_BUTTON_MIN_WIDTH,
  TV_PAD_BOTTOM,
  TV_PAD_TOP,
  TV_PAD_X,
  tvButtonInk,
  tvButtonLabelBox,
  chunkTv,
  tvGrid,
  tvRowGap,
  type TvGrid,
} from '@/lib/tv-surface';
import { L } from '@/lib/l10n';
import { Text } from '@/ui/Text';
import { useVisualEffects } from '@/ui/effects';
import { currentFinish, isGlass, theme as t } from '@/ui/theme';
import { TVPressable, tvFocusStyle } from '@/ui/tv-pressable';

const { Platform, ScrollView, TextInput, View, useWindowDimensions } = ReactNative;
type ViewProps = ComponentProps<typeof View>;
type TvFieldProps = ComponentProps<typeof TextInput>;
/** Les vues d’habillage ne doivent pas prendre le focus : sinon la télé allume une pastille blanche sans le texte. */
const inert = { isTVSelectable: false } as ViewProps;

/**
 * Marge d’overscan Apple TV à 1920×1080 : 90 pt sur les côtés, 60 pt en haut.
 * Le bas est un peu plus large pour que l’ombre du focus (échelle 1,08) reste à l’écran.
 */
export const tvPad = { paddingHorizontal: TV_PAD_X, paddingTop: TV_PAD_TOP, paddingBottom: TV_PAD_BOTTOM };

/** Fenêtre réelle. Sur Apple TV un rapport portrait est remis en 16:9. */
export function useTvFrame(): { width: number; height: number } {
  const { width, height } = useWindowDimensions();
  return tvFrame(width, height, Platform.isTV);
}

/** Grille du salon pour la largeur réelle de la fenêtre (pas une mesure figée au chargement). */
export function useTvGrid(opts?: { minColumns?: number; maxColumns?: number; minTile?: number }): TvGrid & { screenWidth: number; screenHeight: number } {
  const frame = useTvFrame();
  const minColumns = opts?.minColumns;
  const maxColumns = opts?.maxColumns;
  const minTile = opts?.minTile;
  const measuredW = frame.width;
  const measuredH = frame.height;
  return useMemo(
    () => ({ ...tvGrid(measuredW, { minColumns, maxColumns, minTile }), screenWidth: measuredW, screenHeight: measuredH }),
    [measuredW, measuredH, minColumns, maxColumns, minTile],
  );
}

type GuideProps = ViewProps;

const TVFocusGuideView: React.ComponentType<GuideProps> =
  (ReactNative as typeof ReactNative & { TVFocusGuideView?: React.ComponentType<GuideProps> }).TVFocusGuideView ?? View;

type Measurable = ElementRef<typeof View>;

const ScrollFocus = createContext<(view: Measurable | null) => void>(() => {});

type FocusClaim = { take: () => boolean };
const FocusClaimCtx = createContext<FocusClaim | null>(null);

function FocusScope({ children }: { children: ReactNode }) {
  const taken = useRef(false);
  const api = useMemo<FocusClaim>(
    () => ({
      take() {
        if (taken.current) return false;
        taken.current = true;
        return true;
      },
    }),
    [],
  );
  return <FocusClaimCtx.Provider value={api}>{children}</FocusClaimCtx.Provider>;
}

/** Vrai seulement au premier affichage de l’écran, puis retiré pour qu’un rendu (horloge, audio) ne ramène pas le focus. */
function useArmedPreferred(preferred?: boolean): boolean {
  const claim = useContext(FocusClaimCtx);
  const [arm, setArm] = useState(() => {
    if (!preferred) return false;
    return claim ? claim.take() : true;
  });
  useEffect(() => {
    if (!arm) return;
    const id = setTimeout(() => setArm(false), 700);
    return () => clearTimeout(id);
  }, [arm]);
  return arm;
}

function isFocused(state: { pressed: boolean }): boolean {
  return Boolean((state as { focused?: boolean }).focused);
}

export function TvScreen({ children }: { children: ReactNode }) {
  return <TVFocusGuideView style={{ flex: 1, backgroundColor: t.bg }}>{children}</TVFocusGuideView>;
}

export function TvScroll({ children, pinEnd, transparent }: { children: ReactNode; pinEnd?: boolean; transparent?: boolean }) {
  const { height: screenH } = useWindowDimensions();
  const screenHRef = useRef(screenH);
  useEffect(() => {
    screenHRef.current = screenH;
  }, [screenH]);
  const ref = useRef<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>(null);
  const offset = useRef(0);
  const lastScroll = useRef(0);
  const setRef = useCallback((node: { scrollTo: (options: { y: number; animated?: boolean }) => void } | null) => {
    ref.current = node;
  }, []);
  const ensure = useCallback((view: Measurable | null) => {
    if (!view || typeof view.measureInWindow !== 'function') return;
    if (Date.now() - lastScroll.current < 500) return;
    view.measureInWindow((_x, y, _w, h) => {
      const screenHNow = screenHRef.current;
      const top = TV_PAD_TOP;
      const bottom = screenHNow - TV_PAD_TOP;
      const onScreen = y >= top && (h >= screenHNow - 120 || y + h <= bottom);
      if (onScreen) return;
      let next = offset.current;
      if (h >= screenHNow - 120) next = offset.current + (y - top);
      else if (y < top) next = offset.current - (top - y);
      else next = offset.current + (y + h - bottom);
      next = Math.max(0, next);
      if (Math.abs(next - offset.current) < 24) return;
      lastScroll.current = Date.now();
      ref.current?.scrollTo({ y: next, animated: false });
    });
  }, []);
  const frame = useTvFrame();
  return (
    <FocusScope>
      <ScrollFocus.Provider value={ensure}>
        <TVFocusGuideView style={{ flex: 1, width: frame.width, height: frame.height }}>
          <ScrollView
            ref={setRef}
            style={{ flex: 1, width: frame.width, height: frame.height, backgroundColor: transparent ? 'transparent' : t.bg }}
            contentContainerStyle={[tvPad, { width: frame.width }, pinEnd ? { flexGrow: 1, justifyContent: 'flex-end' } : { flexGrow: 1 }]}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={(e) => {
              offset.current = e.nativeEvent.contentOffset.y;
            }}
          >
            {children}
          </ScrollView>
        </TVFocusGuideView>
      </ScrollFocus.Provider>
    </FocusScope>
  );
}

/** Rangée. L’écart suit la largeur réelle pour que le focus à 1,08 ne recouvre pas le voisin. */
export function TvRow({ children, gap }: { children: ReactNode; gap?: number }) {
  const { width } = useWindowDimensions();
  const g = gap ?? tvRowGap(width);
  return <TVFocusGuideView style={{ flexDirection: 'row', flexWrap: 'wrap', gap: g, marginTop: 20, alignItems: 'stretch', overflow: 'visible' }}>{children}</TVFocusGuideView>;
}

export function TvColumn({ children }: { children: ReactNode }) {
  return <TVFocusGuideView style={{ marginTop: 18, gap: 24, overflow: 'visible' }}>{children}</TVFocusGuideView>;
}

/**
 * Liste du salon. Pas de FlatList : sur tvOS la liste virtualisée dans un guide de focus
 * mesure souvent une hauteur 0 et n’affiche aucune ligne (ni en-tête, ni Retour).
 */
export function TvVirtualList<T>({
  data,
  keyExtractor,
  renderItem,
  header,
  grid,
}: {
  data: readonly T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: (item: T) => ReactNode;
  header?: ReactNode;
  /** Plusieurs colonnes selon la largeur. Sans ça, une seule colonne pleine largeur. */
  grid?: boolean;
}) {
  const frame = useTvFrame();
  const spec = useTvGrid();
  const columns = grid ? spec.columns : 1;
  const gap = grid ? spec.gap : 24;
  const rows = useMemo(() => chunkTv(data, columns), [data, columns]);
  const tileW = columns > 1 ? spec.tileWidth : Math.max(280, frame.width - TV_PAD_X * 2);
  return (
    <View style={{ flex: 1, width: frame.width, height: frame.height, minHeight: frame.height, backgroundColor: t.bg }} {...inert}>
    <FocusScope>
      <TVFocusGuideView style={{ flex: 1, width: frame.width, height: frame.height, backgroundColor: t.bg }}>
        <ScrollView style={{ flex: 1, width: frame.width, height: frame.height }} contentContainerStyle={[tvPad, { width: frame.width, flexGrow: 1 }]}>
          {header}
          {rows.map((row) => (
            <View key={row.map((cell) => keyExtractor(cell.item, cell.index)).join('\u0000')} style={{ flexDirection: 'row', gap, marginBottom: gap, width: frame.width - TV_PAD_X * 2, overflow: 'visible' }}>
              {row.map((cell) => (
                <View key={keyExtractor(cell.item, cell.index)} style={{ width: tileW, minWidth: tileW, minHeight: 132, flexGrow: 0, flexShrink: 0, overflow: 'visible' }}>
                  {renderItem(cell.item)}
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </TVFocusGuideView>
    </FocusScope>
    </View>
  );
}

export function TvTitle({ children }: { children: ReactNode }) {
  return <Text style={{ color: t.text, fontSize: 56, fontWeight: '800', letterSpacing: -0.8 }}>{children}</Text>;
}

export function TvMuted({ children }: { children: ReactNode }) {
  return <Text style={{ color: t.muted, fontSize: 28, lineHeight: 38, marginTop: 10 }}>{children}</Text>;
}

function chrome(minHeight: number, block?: boolean): React.ComponentProps<typeof View>['style'] {
  return {
    minHeight,
    minWidth: TV_BUTTON_MIN_WIDTH,
    alignSelf: block ? 'stretch' : 'flex-start',
    borderRadius: 22,
    paddingHorizontal: 28,
    paddingVertical: 20,
    justifyContent: 'center',
    backgroundColor: TV_CARD_BG,
    overflow: 'visible',
  };
}

/** Liseré du thème verre, dessiné dans la carte : le parent ne coupe pas l’échelle de focus. */
function TvSheen() {
  const gold = currentFinish() === 'verre-or' || currentFinish() === 'nuits';
  return <View pointerEvents="none" style={{ position: 'absolute', top: 10, left: 18, right: 18, height: 6, borderRadius: 3, backgroundColor: gold ? 'rgba(227,190,90,0.7)' : 'rgba(255,255,255,0.45)' }} />;
}

export function TvFocusable({
  preferred,
  onPress,
  block,
  minHeight = 120,
  label,
  children,
}: {
  preferred?: boolean;
  onPress?: () => void;
  block?: boolean;
  minHeight?: number;
  label?: string;
  children: (focused: boolean) => ReactNode;
}) {
  const arm = useArmedPreferred(preferred);
  const [hot, setHot] = useState(false);
  const box = useRef<Measurable>(null);
  const ensure = useContext(ScrollFocus);
  const fx = useVisualEffects();
  const relief = isGlass() && fx.blur;
  return (
    <View ref={box} collapsable={false} {...inert} style={{ flexGrow: block ? 1 : undefined, width: block ? '100%' : undefined, overflow: 'visible' }}>
      <TVPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: hot }}
        hasTVPreferredFocus={arm}
        onFocus={() => {
          setHot(true);
          ensure(box.current);
        }}
        onBlur={() => setHot(false)}
        onPress={onPress}
        style={chrome(minHeight, block)}
      >
        {(state) => {
          const on = isFocused(state) || hot;
          return (
            <>
              {relief && !on ? <TvSheen /> : null}
              {children(on)}
            </>
          );
        }}
      </TVPressable>
    </View>
  );
}

/** Tuile, bouton, ligne ou carte. Le focus est or clair, bord blanc, échelle 1,08. */
export function TvButton({
  label,
  hint,
  aside,
  asideFont,
  badge,
  onPress,
  preferred,
  locked,
  block,
}: {
  label: string;
  hint?: string;
  aside?: string;
  asideFont?: string;
  badge?: string;
  onPress: () => void;
  preferred?: boolean;
  locked?: boolean;
  block?: boolean;
}) {
  return (
    <TvFocusable preferred={preferred} onPress={onPress} block={block} minHeight={132} label={hint ? `${label}. ${hint}` : label}>
      {(on) => {
        const colors = tvButtonInk(on);
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <View style={tvButtonLabelBox(!!block)}>
              <Text allowFontScaling={false} numberOfLines={2} style={{ color: colors.ink, fontSize: TV_BUTTON_LABEL_SIZE, fontWeight: '800', width: '100%' }}>{label}</Text>
              {hint ? <Text allowFontScaling={false} numberOfLines={2} style={{ color: colors.hint, fontSize: TV_BUTTON_HINT_SIZE, marginTop: 6, width: '100%' }}>{hint}</Text> : null}
              {badge ? <Text allowFontScaling={false} style={{ color: colors.badge, fontSize: TV_BUTTON_HINT_SIZE, fontWeight: '800', marginTop: 8 }}>{badge}</Text> : null}
              {locked ? <Text allowFontScaling={false} style={{ color: colors.badge, fontSize: TV_BUTTON_HINT_SIZE, fontWeight: '800', marginTop: 8 }}>{L('Zikru Premium')}</Text> : null}
            </View>
            {aside ? <Text allowFontScaling={false} style={{ color: colors.ink, fontSize: 40, fontFamily: asideFont }}>{aside}</Text> : null}
          </View>
        );
      }}
    </TvFocusable>
  );
}

export function TvField({
  label,
  value,
  onChange,
  preferred,
  autoCapitalize = 'none',
  keyboardType = 'default',
  maxLength,
  secureTextEntry,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  preferred?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: TvFieldProps['keyboardType'];
  maxLength?: number;
  secureTextEntry?: boolean;
}) {
  const arm = useArmedPreferred(preferred);
  const [hot, setHot] = useState(false);
  const box = useRef<Measurable>(null);
  const ensure = useContext(ScrollFocus);
  const fx = useVisualEffects();
  const relief = isGlass() && fx.blur && !hot;
  return (
    <View ref={box} collapsable={false} style={{ overflow: 'visible' }}>
      <Text style={{ color: t.text, fontSize: 26, fontWeight: '700', marginBottom: 8 }}>{label}</Text>
      <View style={{ overflow: 'visible' }}>
        {relief ? <TvSheen /> : null}
        <TextInput
          value={value}
          onChangeText={onChange}
          hasTVPreferredFocus={arm}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          placeholderTextColor={TV_ON_CARD_MUTED}
          onFocus={() => {
            setHot(true);
            ensure(box.current);
          }}
          onBlur={() => setHot(false)}
          style={[
            {
              color: hot ? TV_FOCUS_INK : TV_ON_CARD,
              fontSize: 34,
              minHeight: 92,
              borderRadius: 18,
              paddingHorizontal: 22,
              paddingTop: relief ? 16 : undefined,
              backgroundColor: TV_CARD_BG,
              overflow: 'visible',
            },
            tvFocusStyle(hot),
          ]}
        />
      </View>
    </View>
  );
}

export function TvBack({ preferred }: { preferred?: boolean }) {
  return <TvButton label={L('Retour')} onPress={() => router.back()} preferred={preferred} />;
}

export function TvPremiumGate({ feature, children }: { feature: TvFeatureId; children: ReactNode }) {
  const premium = usePremium();
  const flags = useFeatureFlags();
  // Gratuit sur iPhone : jamais de mur, même si l’achat n’est pas chargé.
  if (!TV_FEATURES[feature].premium) return <>{children}</>;
  const entitled = tvPremiumActive(premium.record, flags.serverPremium ? { plan: 'premium' } : null);
  if (!premium.ready && !flags.ready) {
    return (
      <TvScroll>
        <TvMuted>{L('Chargement…')}</TvMuted>
      </TvScroll>
    );
  }
  if (tvFeatureAllowed(feature, entitled, premium.payments)) return <>{children}</>;
  return (
    <TvScroll>
      <TvTitle>{L('Zikru Premium')}</TvTitle>
      <TvMuted>
        {L('Zikru Premium : abonnement annuel ou achat à vie. Le prix, la devise et la durée sont ceux du magasin, affichés avant le paiement.')}
        {' — '}
        {L('Il débloque seulement la création de zikrs personnels et la création de groupes. Le reste de l’application reste gratuit.')}
      </TvMuted>
      {premium.priceView.status === 'loading' ? <TvMuted>{L('Chargement du prix…')}</TvMuted> : null}
      {premium.priceView.status === 'unavailable' ? <TvMuted>{L('Le prix n’est pas disponible. Aucun montant n’est affiché tant que le magasin ne l’a pas confirmé.')}</TvMuted> : null}
      {premium.priceView.status === 'ready'
        ? premium.priceView.offers.map((offer) => <TvMuted key={offer.productId}>{offer.displayPrice}</TvMuted>)
        : null}
      <TvMuted>{L('L’abonnement annuel se renouvelle automatiquement, sauf résiliation au moins 24 heures avant la fin de la période. Vous pouvez le résilier dans les abonnements du magasin.')}</TvMuted>
      <TvMuted>{L('L’achat à vie est un seul paiement, sans renouvellement.')}</TvMuted>
      <TvMuted>{L('La mémorisation du Coran reste entièrement gratuite.')}</TvMuted>
      <TvMuted>{L('Rejoindre avec une invitation ou une demande acceptée reste gratuit, comme les horaires, la qibla, le Coran, l’adhan, le tasbih et les zikrs déjà inclus.')}</TvMuted>
      <TvMuted>{L('Vous pouvez restaurer cet achat sur iPhone, iPad et Apple Watch avec le même compte Apple, depuis l’écran Premium.')}</TvMuted>
      <TvMuted>{L('Le même compte Apple ouvre Premium sur iPhone, iPad et Apple Watch. Cet achat ne s’ouvre pas sur Android, et un achat Android ne s’ouvre pas ici.')}</TvMuted>
      <TvRow>
        <TvButton preferred label={L('Restaurer les achats')} hint={L('Même identifiant Apple que sur iPhone')} onPress={() => void premium.restore()} />
        <TvButton label={L('Retour')} onPress={() => router.back()} />
      </TvRow>
      {premium.phase === 'success' ? <TvMuted>{L('Premium est actif sur cet appareil.')}</TvMuted> : null}
      {premium.phase === 'offline' ? <TvMuted>{L('Pas de connexion. Réessayez quand vous serez en ligne.')}</TvMuted> : null}
    </TvScroll>
  );
}
