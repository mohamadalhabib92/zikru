import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { TVPressable, type TVPressableProps } from '@/ui/tv-pressable';
import { hasSidebar, SIDEBAR_WIDTH } from '@/ui/ds';
import { Ionicons, type IconName } from '@/ui/kit';
import { useDataReady } from '@/lib/data';
import { usePrayerReminders } from '@/lib/reminders';
import { useWidgetSync } from '@/lib/widget-sync';
import { useShortcuts } from '@/lib/use-shortcuts';
import { isRTL } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { GlassFill } from '@/ui/glass';
import { L } from '@/lib/l10n';
import { glassHairline, isGlass, theme as t } from '@/ui/theme';
import { sanitizeLandscape } from '@/lib/landscapes';

export default function TabsLayout() {
  const { s, t: tr, ready } = useSettings();
  const dataReady = useDataReady();
  usePrayerReminders();
  useWidgetSync();
  useShortcuts({ prayers: tr.w_next, wird: tr.sc_wird, tasbih: tr.sc_tasbih });
  const { width } = useWindowDimensions();
  const glass = isGlass();
  // iPad paysage / grand iPad / ordinateur : barre latérale ; iPhone, iPad portrait et Split View étroit : onglets en bas.
  const sidebar = hasSidebar(width);
  const rtl = isRTL(s.lang);
  const landscape = sanitizeLandscape(s.landscape);
  // Avant l’onboarding : sur Apple TV cet arbre ne doit jamais dessiner la barre d’onglets ni l’assistant iPhone.
  if (Platform.isTV) return <Redirect href="/tv" />;
  if (!ready || !dataReady)
    return (
      <View accessibilityRole="progressbar" accessibilityLabel={L('Chargement')} style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  if (!s.onboarded) return <Redirect href="/onboarding" />;
  const icon = (name: IconName, active: IconName) =>
    function TabIcon({ color, size, focused }: { color: unknown; size: number; focused: boolean }) {
      return <Ionicons name={focused ? active : name} color={typeof color === 'string' ? color : undefined} size={size - 1} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: glass ? 'transparent' : t.bg },
        headerBackground: glass ? () => <GlassFill /> : undefined,
        headerTintColor: t.text,
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerShadowVisible: false,
        tabBarPosition: sidebar ? (rtl ? 'right' : 'left') : 'bottom',
        tabBarLabelPosition: sidebar ? 'beside-icon' : undefined,
        tabBarBackground: glass ? () => <GlassFill /> : undefined,
        tabBarStyle: sidebar
          ? { backgroundColor: glass ? 'transparent' : t.surface, borderColor: glass ? glassHairline() : t.border, borderWidth: StyleSheet.hairlineWidth, minWidth: SIDEBAR_WIDTH, width: SIDEBAR_WIDTH, paddingTop: 24 }
          : { backgroundColor: glass ? 'transparent' : t.surface, borderTopColor: glass ? glassHairline() : t.border, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 60 },
        tabBarActiveTintColor: sidebar ? t.onPrimary : t.primary,
        tabBarActiveBackgroundColor: sidebar ? t.primary : undefined,
        tabBarInactiveTintColor: t.muted,
        // Les libellés d'onglets ne grossissent pas au-delà de la barre (iOS affiche la grande vignette d'accessibilité à l'appui long).
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: sidebar ? { fontSize: 15, fontWeight: '600' } : { fontSize: 11, fontWeight: '700' },
        sceneStyle: { backgroundColor: landscape === 'none' ? t.bg : 'transparent' },
        ...(Platform.isTV ? { tabBarButton: (props) => <TVPressable {...(props as unknown as TVPressableProps)} /> } : {}),
      }}
    >
      <Tabs.Screen name="index" options={{ headerShown: false, title: tr.tab_home, tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="prayers" options={{ title: tr.prayer_times, tabBarLabel: tr.tab_prayers, tabBarIcon: icon('time-outline', 'time') }} />
      <Tabs.Screen name="tasbih" options={{ title: tr.tab_tasbih, tabBarIcon: icon('ellipse-outline', 'radio-button-on') }} />
      <Tabs.Screen name="read" options={{ headerShown: false, title: tr.tab_read, tabBarIcon: icon('book-outline', 'book') }} />
      <Tabs.Screen name="more" options={{ headerShown: false, title: tr.tab_more, tabBarIcon: icon('grid-outline', 'grid') }} />
    </Tabs>
  );
}
