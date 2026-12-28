import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { afterLoginRoute } from '@/lib/community/api';
import { EMAIL_OTP_MAX, emailOtpAccepted, emailOtpDigits } from '@/lib/join-codes';
import { routeAfterAuth } from '@/lib/tv-surface';
import { useAuth } from '@/lib/community/auth';
import { useConsent } from '@/lib/consent';
import { privacyText } from '@/lib/privacy-text';
import { useSettings } from '@/lib/settings';
import { brand as b } from '@/ui/theme';
import { Button, Card, Field, H1, Ionicons, Muted, Notice, Screen, Spacer } from '@/ui/kit';
import { L } from '@/lib/l10n';
import { isReviewDemoEmail } from '@/lib/review-demo';

/** Connexion par e-mail : code à usage unique (ou lien magique dans le même e-mail). */
export default function AuthScreen() {
  const auth = useAuth();
  const { s } = useSettings();
  const pt = privacyText(s.lang);
  const [consent, choose] = useConsent();
  const agreed = consent.account === true;
  // Adresse déjà utilisée sur cet appareil : pré-remplie (pour « Renvoyer un lien ») tant que rien n’est saisi.
  const [typed, setEmail] = useState<string | null>(null);
  const email = typed ?? auth.lastEmail;
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const reviewDemo = isReviewDemoEmail(email);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [cool, setCool] = useState(0);
  useEffect(() => {
    if (auth.session) void afterLoginRoute().then((r) => router.replace(routeAfterAuth(Platform.isTV, r) as '/community'));
  }, [auth.session]);
  useEffect(() => {
    if (cool <= 0) return;
    const i = setTimeout(() => setCool(cool - 1), 1000);
    return () => clearTimeout(i);
  }, [cool]);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await auth.sendCode(email);
      auth.clearLinkError();
      setSent(true);
      setCool(60);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: L("Connexion") }} />
      <H1>Connexion</H1>
      <Muted>Pour votre famille et vos cercles. Sans mot de passe : nous vous envoyons un code par e-mail.</Muted>
      <Spacer />
      {auth.linkError ? (
        <View testID="auth-link-error">
          <Notice tone="warning" title="Lien expiré, renvoyer un lien" text={auth.linkError} />
          <Spacer h={8} />
          <Button
            icon="refresh-outline"
            title={cool > 0 ? L('Renvoyer un lien ({n} s)', { n: cool }) : 'Renvoyer un lien'}
            disabled={!valid || !agreed || cool > 0}
            loading={busy}
            onPress={send}
          />
          {!valid || !agreed ? <Muted style={{ marginTop: 6 }}>Vérifiez votre adresse et cochez l’accord ci-dessous, puis renvoyez.</Muted> : null}
          <Spacer />
        </View>
      ) : null}
      <Card>
        <Field
          label="Adresse e-mail"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          value={email}
          onChangeText={(v) => (setEmail(v), setSent(false))}
        />
        <Pressable
          testID="account-consent"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }} aria-checked={agreed}
          onPress={() => choose('account', !agreed)}
          style={{ flexDirection: s.lang === 'ar' ? 'row-reverse' : 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 10 }}
        >
          <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={24} color={agreed ? b.green : b.inkMuted} />
          <Text style={{ flex: 1, color: b.ink, lineHeight: 20, textAlign: s.lang === 'ar' ? 'right' : 'left' }}>{pt.account_check}</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={{ paddingBottom: 10 }}>
          <Text style={{ color: b.green, fontWeight: '700', textDecorationLine: 'underline' }}>{pt.policy_link}</Text>
        </Pressable>
        {!agreed ? (
          <View style={{ paddingBottom: 8 }}>
            <Text style={{ color: b.inkMuted, fontSize: 13 }}>{pt.account_required}</Text>
          </View>
        ) : null}
        {reviewDemo ? (
          <>
            <Muted>{L('Compte de démonstration pour la révision : saisissez le mot de passe fourni dans les notes, sans e-mail.')}</Muted>
            <Spacer h={8} />
            <Field
              label="Mot de passe de démonstration"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              value={password}
              onChangeText={setPassword}
            />
            <Button
              title="Connexion de démonstration"
              icon="checkmark"
              disabled={!agreed || password.length < 8}
              loading={busy}
              onPress={async () => {
                setBusy(true);
                setErr(null);
                try {
                  await auth.signInReviewDemo(email, password);
                } catch (e) {
                  setErr((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        ) : !sent ? (
          <Button title="Recevoir un code" icon="mail-outline" disabled={!valid || !agreed} loading={busy} onPress={send} />
        ) : (
          <>
            <Notice tone="success" title="E-mail envoyé" text="Saisissez le code reçu par e-mail : c’est le plus sûr. Le lien marche aussi, s’il est ouvert sur cet appareil dans l’heure. Pensez aux indésirables." />
            <Spacer h={8} />
            <Field
              label="Code reçu par e-mail"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={EMAIL_OTP_MAX}
              value={code}
              onChangeText={(v) => setCode(emailOtpDigits(v))}
            />
            <Button
              title="Valider"
              icon="checkmark"
              disabled={!agreed || !emailOtpAccepted(code)}
              loading={busy}
              onPress={async () => {
                setBusy(true);
                setErr(null);
                try {
                  await auth.verifyCode(email, emailOtpDigits(code));
                } catch (e) {
                  setErr((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
            <Spacer h={8} />
            <Button variant="ghost" title={cool > 0 ? L('Renvoyer le code ({n} s)', { n: cool }) : 'Renvoyer le code'} disabled={cool > 0} onPress={send} />
          </>
        )}
        {err ? <Muted style={{ color: '#E57373', marginTop: 8 }}>{err}</Muted> : null}
      </Card>
      <Spacer />
      <Muted>Les enfants n’ont pas besoin d’adresse : un parent peut les ajouter comme « enfant géré » dans la famille.</Muted>
    </Screen>
  );
}
