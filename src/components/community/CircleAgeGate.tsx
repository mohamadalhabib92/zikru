import { useEffect, useState } from 'react';
import { myBirthDate, setBirthDate, frError } from '@/lib/community/api';
import { Button, Field, Muted, Notice } from '@/ui/kit';
import { L } from '@/lib/l10n';

/** Avant de créer ou rejoindre un cercle : date de naissance, 16 ans révolus côté serveur. */
export function CircleAgeGate({ onReady }: { onReady: (ok: boolean) => void }) {
  const [birth, setBirth] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    myBirthDate()
      .then((d) => {
        if (!alive) return;
        setBirth(d);
        onReady(!!d);
      })
      .catch(() => {
        if (alive) onReady(false);
      });
    return () => {
      alive = false;
    };
  }, [onReady]);
  if (birth) return null;
  return (
    <>
      <Muted>{L('Les cercles sont réservés aux personnes de 16 ans ou plus.')}</Muted>
      <Field label={L('Date de naissance (AAAA-MM-JJ)')} value={draft} onChangeText={setDraft} placeholder="1990-01-31" />
      {err ? <Notice tone="warning" title={L('Date de naissance')} text={err} /> : null}
      <Button
        title={L('Enregistrer la date')}
        loading={busy}
        onPress={() => {
          setBusy(true);
          setErr(null);
          void setBirthDate(draft.trim())
            .then((d) => {
              setBirth(d);
              onReady(true);
            })
            .catch((e) => {
              setErr(frError(e));
              onReady(false);
            })
            .finally(() => setBusy(false));
        }}
      />
    </>
  );
}
