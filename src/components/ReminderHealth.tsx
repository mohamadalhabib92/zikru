import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { exactAlarmPermission, openAppSettings, openExactAlarmSettings, reminderPermission, requestReminderPermission, sendTestNotification } from '@/lib/reminders';
import { L } from '@/lib/l10n';
import { Button, Card, H2, Muted, Notice, Screen, Spacer } from '@/ui/kit';

type Perm = 'granted' | 'denied' | 'undetermined';
type Exact = 'granted' | 'denied' | 'unsupported';

/** « Mes rappels fonctionnent-ils ? » — permission, alarme exacte, batterie ou Concentration, son, essai à 1 minute. */
export function ReminderHealth() {
  const [perm, setPerm] = useState<Perm>('undetermined');
  const [exact, setExact] = useState<Exact>('unsupported');
  const [sent, setSent] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const refresh = () => {
    void reminderPermission().then(setPerm);
    void exactAlarmPermission().then(setExact);
  };
  useEffect(() => {
    refresh();
    return () => {
      player.current?.pause();
      player.current?.remove();
      player.current = null;
    };
  }, []);

  const permText = perm === 'granted' ? L('Notifications autorisées') : perm === 'denied' ? L('Notifications refusées') : L('Notifications pas encore demandées');

  return (
    <Screen>
      <Muted>{L('Zikru vérifie ici si l’adhan peut arriver à l’heure.')}</Muted>
      <Muted>{L('Les notifications servent à vous prévenir à l’heure de la prière, sur cet appareil, sans serveur.')}</Muted>
      <Spacer h={12} />
      <H2>{L('Notifications')}</H2>
      <Card>
        <Muted>{permText}</Muted>
        {perm !== 'granted' ? (
          <Button
            title={perm === 'denied' ? L('Ouvrir les Réglages') : L('Autoriser les notifications')}
            icon="notifications-outline"
            onPress={() => {
              if (perm === 'denied') void openAppSettings();
              else void requestReminderPermission().then(() => refresh());
            }}
          />
        ) : null}
        {Platform.OS === 'ios' ? <Muted>{L('Sur iPhone, un mode Concentration ou le résumé programmé peut retarder l’adhan. Autorisez les notifications immédiates pour Zikru.')}</Muted> : null}
      </Card>
      {Platform.OS === 'android' ? (
        <>
          <H2>{L('Alarme exacte')}</H2>
          <Card>
            {exact === 'granted' ? <Muted>{L('Accordée')}</Muted> : null}
            {exact === 'denied' ? <Notice tone="warning" title={L('Sans l’alarme exacte, l’adhan peut arriver en retard.')} /> : null}
            {exact === 'denied' ? (
              <Button
                title={L('Autoriser l’alarme exacte')}
                variant="secondary"
                onPress={() => {
                  void openExactAlarmSettings().finally(() => refresh());
                }}
              />
            ) : null}
          </Card>
          <H2>{L('Économie de batterie')}</H2>
          <Card>
            <Muted>{L('Sur certains téléphones, l’économie de batterie retarde l’adhan. Choisissez « sans restriction » pour Zikru.')}</Muted>
            <Button title={L('Ouvrir les réglages du téléphone')} variant="secondary" onPress={() => void openAppSettings()} />
          </Card>
        </>
      ) : null}
      <H2>{L('Son de la notification')}</H2>
      <Card>
        <Muted>{L('Le son court dure moins de 30 secondes. Toucher la notification lance l’adhan complet.')}</Muted>
        {Platform.OS === 'web' ? (
          <Muted>{L('Non disponible ici')}</Muted>
        ) : (
          <Button
            title={L('Écouter le son court')}
            icon="volume-medium-outline"
            variant="secondary"
            onPress={() => {
              player.current?.remove();
              const next = createAudioPlayer(require('../../assets/audio/adhan_cue.wav'));
              player.current = next;
              next.play();
            }}
          />
        )}
      </Card>
      <Spacer h={8} />
      <Button
        title={L('Essai dans 1 minute')}
        icon="time-outline"
        onPress={() => {
          void (async () => {
            const cur = await reminderPermission();
            if (cur === 'denied') return;
            if (cur !== 'granted' && !(await requestReminderPermission())) {
              refresh();
              return;
            }
            await sendTestNotification(L('Zikru'), L('Un essai part dans une minute. S’il n’arrive pas, revenez ici.'), 60);
            setSent(true);
            refresh();
          })();
        }}
      />
      {sent ? <Muted>{L('Un essai part dans une minute. S’il n’arrive pas, revenez ici.')}</Muted> : null}
      <Spacer h={24} />
    </Screen>
  );
}
