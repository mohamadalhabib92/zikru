import { Redirect, useLocalSearchParams } from 'expo-router';
import { parseCircleLink } from '@/lib/circle-link';

/** Lien https://go.zikru.app/c/CODE ou zikru://c/CODE : ouvre l’invitation. */
export default function CircleLinkScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const parsed = parseCircleLink(`https://go.zikru.app/c/${String(code ?? '')}`) ?? String(code ?? '').toUpperCase();
  return <Redirect href={{ pathname: '/join', params: { code: parsed } }} />;
}
