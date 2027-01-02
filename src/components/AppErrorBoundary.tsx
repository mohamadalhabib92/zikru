import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { uiLang } from '@/lib/l10n';
import { LAUNCH_FALLBACK } from '@/lib/launch-copy';
import { clearLaunchError, firstLaunchError, formatLaunchReport, lastLaunchError, subscribeLaunchError, type LaunchError } from '@/lib/launch-guard';

function fallbackCopy() {
  try {
    const lang = uiLang();
    if (lang === 'en' || lang === 'ar') return LAUNCH_FALLBACK[lang];
  } catch {
    /* français si la langue n’est pas encore lisible */
  }
  return LAUNCH_FALLBACK.fr;
}

// Filet de sécurité : une erreur JavaScript affiche un écran explicatif au lieu de fermer l'app.
// Couleurs fixes : le thème peut être la cause de l’erreur.
type Props = { children: ReactNode };
type State = { error: Error | null };

export function ErrorScreen({ error, retry }: { error: Error; retry: () => void }) {
  const copy = fallbackCopy();
  const title = copy.title;
  const body = copy.body;
  const again = copy.again;
  return (
    <View accessibilityRole="alert" accessibilityLabel={`${title}. ${body}`} style={{ flex: 1, backgroundColor: '#0E1A17', padding: 24, paddingTop: 72 }}>
      <Text maxFontSizeMultiplier={2} style={{ color: '#F2EBDD', fontSize: 22, fontWeight: '700', marginBottom: 8 }}>
        {title}
      </Text>
      <Text maxFontSizeMultiplier={2} style={{ color: '#B8C4BE', fontSize: 15, marginBottom: 16, lineHeight: 22 }}>
        {body}
      </Text>
      <ScrollView style={{ flex: 1, backgroundColor: '#15241F', borderRadius: 12, padding: 12, marginBottom: 16 }}>
        <Text selectable maxFontSizeMultiplier={1.4} style={{ color: '#E8B36B', fontFamily: 'Menlo', fontSize: 12 }}>
          {String(error?.name ?? 'Error')}: {String(error?.message ?? error)}
          {'\n\n'}
          {String(error?.stack ?? '').split('\n').slice(0, 12).join('\n')}
        </Text>
      </ScrollView>
      <Pressable
        onPress={retry}
        accessibilityRole="button"
        accessibilityLabel={again}
        style={{ backgroundColor: '#2E7D5B', borderRadius: 12, minHeight: 48, padding: 14, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text maxFontSizeMultiplier={1.6} style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{again}</Text>
      </Pressable>
    </View>
  );
}

function LaunchGuardScreen({ children }: { children: ReactNode }) {
  const [launch, setLaunch] = useState<LaunchError | null>(() => lastLaunchError());
  useEffect(() => subscribeLaunchError(setLaunch), []);
  if (launch) {
    const first = firstLaunchError() ?? launch;
    const error = new Error(formatLaunchReport() || first.message);
    error.name = first.name || 'Error';
    error.stack = first.stack;
    return (
      <ErrorScreen
        error={error}
        retry={() => {
          clearLaunchError();
          setLaunch(null);
        }}
      />
    );
  }
  return children;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Zikru] erreur interceptée', error, info?.componentStack);
  }
  render() {
    if (this.state.error) return <ErrorScreen error={this.state.error} retry={() => this.setState({ error: null })} />;
    return <LaunchGuardScreen>{this.props.children}</LaunchGuardScreen>;
  }
}
