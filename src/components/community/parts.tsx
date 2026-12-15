import { router } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform, Share, View } from 'react-native';
import { Text } from '@/ui/Text';
import { PWA_URL } from '@/lib/backend';
import { callRights, callStatus } from '@/lib/calls/api';
import { availability, LABEL_TRANSIT, type CallAvailability } from '@/lib/calls/core';
import { callsSupported } from '@/lib/calls/support';
import * as api from '@/lib/community/api';
import { useAuth } from '@/lib/community/auth';
import { useCommunity } from '@/lib/community/sync';
import { Badge, Button, Card, Chip, Field, H2, Ionicons, Muted, Notice, Row, Segmented, Spacer, Toggle } from '@/ui/kit';
import { theme as t } from '@/ui/theme';
import { uiLang, L } from '@/lib/l10n';
import { formatCount, formatDate } from '@/lib/locale-format';

export const fmt = (n: number) => formatCount(n, uiLang());

/** Confirmation (Alert natif, window.confirm sur le web). */
export function confirmAsk(title: string, text: string, ok: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${L(title)}\n\n${L(text)}`)) onOk();
    return;
  }
  Alert.alert(L(title), L(text), [
    { text: L('Annuler'), style: 'cancel' },
    { text: L(ok), style: 'destructive', onPress: onOk },
  ]);
}

/** Chargement simple avec erreur lisible et rechargement. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const key = JSON.stringify(deps);
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const [slot, setSlot] = useState<{ key: string; data: T | null; error: string | null } | null>(null);
  const [pending, setPending] = useState(false);
  const current = slot && slot.key === key ? slot : null;
  const reload = useCallback(async () => {
    setPending(true);
    try {
      const data = await fnRef.current();
      setSlot({ key, data, error: null });
    } catch (e) {
      setSlot({ key, data: null, error: api.frError(e) });
    } finally {
      setPending(false);
    }
  }, [key]);
  useEffect(() => {
    let alive = true;
    void fnRef.current()
      .then((data) => {
        if (alive) setSlot({ key, data, error: null });
      })
      .catch((e) => {
        if (alive) setSlot({ key, data: null, error: api.frError(e) });
      });
    return () => {
      alive = false;
    };
  }, [key]);
  const setData = useCallback(
    (data: T | null) => {
      setSlot({ key, data, error: null });
    },
    [key],
  );
  return { data: current?.data ?? null, error: current?.error ?? null, loading: current == null || pending, reload, setData };
}

export function ProgressBar({ value, target }: { value: number; target: number }) {
  const pct = target > 0 ? Math.min(1, value / target) : 0;
  return (
    <View style={{ height: 10, backgroundColor: t.surfaceAlt, borderRadius: 5, marginTop: 10 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: target, now: value }}>
      <View style={{ width: `${pct * 100}%`, height: 10, backgroundColor: pct >= 1 ? t.success : t.primary, borderRadius: 5 }} />
    </View>
  );
}

export function ErrorNote({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <View>
      <Notice tone="warning" title="Impossible de charger" text={error} />
      {onRetry ? <Button small variant="secondary" icon="refresh" title="Réessayer" onPress={onRetry} /> : null}
      <Spacer h={8} />
    </View>
  );
}

const ROLE_FR: Record<string, string> = { parent: 'Parent', adult: 'Adulte', child: 'Enfant', guest: 'Invité·e', founder: 'Fondateur', moderator: 'Modérateur', member: 'Membre' };
export const roleFr = (r: string) => ROLE_FR[r] ?? r;

/** Objectif commun : avancée, détail par membre (selon les choix de partage), contribution. */
export function GoalCard({
  goal,
  scopeName,
  canAdmin,
  gentle,
  managedChildren = [],
  onMove,
}: {
  goal: api.Goal;
  scopeName: string;
  canAdmin: boolean;
  onMove?: (dir: -1 | 1) => Promise<void>;
  /** Mode enfant : pas de comparaison entre membres. */
  gentle?: boolean;
  managedChildren?: { id: string; name: string }[];
}) {
  const c = useCommunity();
  const [p, setP] = useState<api.GoalProgress | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [custom, setCustom] = useState('');
  const [targetTxt, setTargetTxt] = useState(String(goal.target));
  const [moveErr, setMoveErr] = useState<string | null>(null);
  const [forMember, setForMember] = useState<string | null>(null);
  const scopeId = (goal.family_id ?? goal.circle_id) as string;
  const load = useCallback(() => {
    void api
      .goalProgress(goal.id)
      .then((next) => {
        setP(next);
        setErr(null);
      })
      .catch((e) => setErr(api.frError(e)));
  }, [goal.id]);
  useEffect(() => {
    load();
    const i = setInterval(() => load(), 15000);
    return () => clearInterval(i);
  }, [load]);
  useEffect(() => {
    if (c.lastSync) load();
  }, [c.lastSync, load]);

  const total = p?.total ?? 0;
  const done = (p?.status ?? goal.status) === 'done' || total >= goal.target;
  const linked = c.isLinked(goal.id);
  const add = (n: number) => c.contribute(goal.id, n, 'manuel', forMember);
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <H2>{goal.title}</H2>
          {goal.formula ? <Muted>{goal.formula}</Muted> : null}
        </View>
        {done ? <Badge label="Objectif atteint" tone="success" /> : <Badge label={`${Math.round(Math.min(1, total / goal.target) * 100)} %`} tone="info" />}
      </Row>
      <ProgressBar value={total} target={goal.target} />
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 8 }}>
        {fmt(total)} <Text style={{ color: t.muted, fontSize: 14, fontWeight: '400' }}>/ {fmt(goal.target)}</Text>
      </Text>
      {gentle ? (
        <Muted>{done ? 'Machā’Allāh, vous l’avez fait ensemble !' : 'Chaque dhikr compte. Ensemble, on avance doucement.'}</Muted>
      ) : p?.members.length ? (
        <View style={{ marginTop: 6 }}>
          {p.members.map((m, i) => (
            <Row key={(m.member_id ?? m.user_id ?? '') + i} style={{ justifyContent: 'space-between' }}>
              <Muted>
                {m.name} · {roleFr(m.role)}
              </Muted>
              <Muted>{m.count != null ? fmt(m.count) : m.participated ? 'a participé ✓' : '—'}</Muted>
            </Row>
          ))}
        </View>
      ) : null}
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
      {!done ? (
        <View style={{ marginTop: 10 }}>
          {managedChildren.length ? (
            <Row wrap gap={6} style={{ marginBottom: 8 }}>
              <Chip label="Pour moi" active={!forMember} onPress={() => setForMember(null)} />
              {managedChildren.map((m) => (
                <Chip key={m.id} label={L('Pour {x}', { x: m.name })} active={forMember === m.id} onPress={() => setForMember(m.id)} />
              ))}
            </Row>
          ) : null}
          <Row wrap gap={8}>
            {[1, 33, 100].map((v) => (
              <Button key={v} small title={`+${v}`} variant="secondary" onPress={() => add(v)} />
            ))}
            <View style={{ flex: 1, minWidth: 90 }}>
              <Field label="Autre" keyboardType="number-pad" value={custom} onChangeText={setCustom} />
            </View>
            <Button
              small
              title="Ajouter"
              onPress={() => {
                add(parseInt(custom, 10));
                setCustom('');
              }}
            />
          </Row>
          <Button
            small
            variant={linked ? 'primary' : 'ghost'}
            icon={linked ? 'link' : 'link-outline'}
            title={linked ? 'Relié à mon tasbih ✓' : 'Relier à mon tasbih (et au compteur Bluetooth)'}
            onPress={() =>
              linked ? c.unlink(goal.id) : c.link({ goalId: goal.id, title: goal.title, scope: goal.scope_type, scopeId, scopeName, memberId: forMember })
            }
          />
          {linked && c.modes[scopeId] === 'nothing' ? <Muted>Votre choix de partage est « Rien » ici : vos appuis ne sont pas envoyés.</Muted> : null}
        </View>
      ) : null}
      {canAdmin ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Field label={L('Nombre cible')} keyboardType="number-pad" value={targetTxt} onChangeText={setTargetTxt} />
          <Row gap={8}>
            <Button
              small
              title={L('Enregistrer le nombre')}
              onPress={() => {
                const n = parseInt(targetTxt, 10);
                if (!(n > 0)) return;
                void api.updateGoalComposition(goal.id, { target: n }).then(load).catch((e) => setMoveErr(api.frError(e)));
              }}
            />
            {onMove ? <Button small variant="ghost" title={L('Monter')} onPress={() => void onMove(-1).catch((e) => setMoveErr(api.frError(e)))} /> : null}
            {onMove ? <Button small variant="ghost" title={L('Descendre')} onPress={() => void onMove(1).catch((e) => setMoveErr(api.frError(e)))} /> : null}
          </Row>
          {moveErr ? <Muted style={{ color: t.danger }}>{moveErr}</Muted> : null}
          <Button
            small
            variant="ghost"
            icon="archive-outline"
            title="Archiver l’objectif"
            onPress={() => confirmAsk('Archiver cet objectif ?', 'Il ne sera plus affiché.', 'Archiver', () => void api.archiveGoal(goal.id).then(load).catch(() => {}))}
          />
        </View>
      ) : null}
    </Card>
  );
}

export function NewGoal({ onCreate }: { onCreate: (g: { title: string; formula: string; target: number }) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [formula, setFormula] = useState('');
  const [target, setTarget] = useState('1000');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <Button small variant="secondary" icon="flag-outline" title="Nouvel objectif commun" onPress={() => setOpen(true)} />;
  return (
    <Card>
      <H2>Nouvel objectif</H2>
      <Field label="Titre" placeholder={L("Salāt ‘alā n-Nabī")} value={title} onChangeText={setTitle} />
      <Field label="Formule (facultatif)" placeholder={L("Allāhumma ṣalli ‘alā Muḥammad")} value={formula} onChangeText={setFormula} />
      <Field label="Objectif" keyboardType="number-pad" value={target} onChangeText={setTarget} error={err} />
      <Row gap={8}>
        <Button
          title="Créer"
          icon="add"
          loading={busy}
          onPress={async () => {
            const n = parseInt(target, 10);
            if (!title.trim() || !(n > 0)) return setErr('Titre et objectif requis.');
            setBusy(true);
            try {
              await onCreate({ title: title.trim(), formula: formula.trim(), target: n });
              setOpen(false);
              setTitle('');
              setFormula('');
            } catch (e) {
              setErr(api.frError(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button title="Annuler" variant="ghost" onPress={() => setOpen(false)} />
      </Row>
    </Card>
  );
}

/** Création et partage d'une invitation (code à usage limité, qui expire). */
export function InvitePanel({ scope, scopeId, scopeName, roles }: { scope: api.ScopeType; scopeId: string; scopeName: string; roles: { label: string; value: string }[] }) {
  const [role, setRole] = useState(roles[0].value);
  const [uses, setUses] = useState(1);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = useLoad(() => api.listInvitations(scope, scopeId), [scope, scopeId]);
  const share = (code: string) => {
    const link = `${PWA_URL}join?code=${code}`;
    void Share.share({
      message: L('Assalāmu ‘alaykum ! Rejoignez « {name} » sur Zikru.\nCode d’invitation : {code}\nDans l’app : Communauté › Rejoindre avec un code, ou ouvrez {link}', { name: scopeName, code, link }),
    }).catch(() => {});
  };
  return (
    <Card>
      <H2>Inviter</H2>
      <Muted>Pour la sécurité, le code n’est conservé que sur cet appareil. Partagez-le maintenant ou créez-en un nouveau plus tard.</Muted>
      <Segmented label="Rôle" options={roles} value={role} onChange={setRole} />
      <Segmented
        label="Utilisations"
        options={[
          { label: '1 personne', value: 1 },
          { label: '5', value: 5 },
          { label: '20', value: 20 },
        ]}
        value={uses}
        onChange={setUses}
      />
      <Segmented
        label="Valable"
        options={[
          { label: '1 jour', value: 1 },
          { label: '7 jours', value: 7 },
          { label: '30 jours', value: 30 },
        ]}
        value={days}
        onChange={setDays}
      />
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
      <Button
        icon="share-outline"
        title="Créer et partager le code"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const inv = await api.createInvitation(scope, scopeId, role, uses, days);
            setErr(null);
            share(inv.code);
            void list.reload();
          } catch (e) {
            setErr(api.frError(e));
          } finally {
            setBusy(false);
          }
        }}
      />
      {list.data?.length ? (
        <View style={{ marginTop: 10 }}>
          <Muted>Invitations actives</Muted>
          {list.data.map((i) => (
            <Row key={i.id} style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <View style={{ flex: 1 }}>
                {i.code ? (
                  <Text style={{ color: t.text, fontWeight: '700', letterSpacing: 1 }}>{i.code}</Text>
                ) : (
                  <Muted style={{ fontSize: 12 }}>Code visible seulement sur l’appareil qui l’a créé</Muted>
                )}
                <Muted style={{ fontSize: 12 }}>
                  {roleFr(i.role)} · {i.uses}/{i.max_uses} · {L('jusqu’au {d}', { d: formatDate(new Date(i.expires_at), uiLang()) })}
                </Muted>
              </View>
              {i.code ? <Button small variant="ghost" icon="share-outline" title="Partager" onPress={() => share(i.code as string)} /> : null}
              <Button small variant="ghost" icon="close" title="Révoquer" onPress={() => void api.revokeInvitation(i.id).then(list.reload).catch(() => {})} />
            </Row>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** Choix de partage par lieu : rien / participation / compteur. */
export function SharingPicker({ scope, scopeId }: { scope: api.ScopeType; scopeId: string }) {
  const { userId } = useAuth();
  const c = useCommunity();
  const mode = c.modes[scopeId] ?? (scope === 'family' ? 'counter' : 'participation');
  const [err, setErr] = useState<string | null>(null);
  return (
    <Card>
      <H2>Ce que je partage ici</H2>
      <Segmented
        options={[
          { label: 'Rien', value: 'nothing' },
          { label: 'Participation', value: 'participation' },
          { label: 'Compteur', value: 'counter' },
        ]}
        value={mode}
        onChange={async (m: api.SharingMode) => {
          if (!userId) return;
          try {
            await api.setSharingMode(scope, scopeId, userId, m);
            await c.refreshModes();
            setErr(null);
          } catch (e) {
            setErr(api.frError(e));
          }
        }}
      />
      <Muted>
        {mode === 'nothing'
          ? 'Rien : vous n’apparaissez pas dans le détail et vos appuis reliés ne sont pas envoyés.'
          : mode === 'participation'
            ? 'Participation : les autres voient seulement que vous avez participé, jamais votre nombre.'
            : 'Compteur : votre nombre de dhikr est visible des membres de ce lieu.'}
      </Muted>
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
    </Card>
  );
}

/** Sessions de zikr en direct du lieu. */
/** Non lus des discussions de groupe (pastilles) ; vide si serveur indisponible, jamais bloquant. */
export function useGroupUnread() {
  const { userId } = useAuth();
  const [rows, setRows] = useState<api.GroupUnread[]>([]);
  const [available, setAvailable] = useState<boolean | null>(api.groupChatAvailable());
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let on = true;
    void (userId ? api.groupUnread() : Promise.resolve([] as api.GroupUnread[])).then((r) => {
      if (!on) return;
      setRows(r);
      setAvailable(api.groupChatAvailable());
    });
    return () => {
      on = false;
    };
  }, [userId, tick]);
  const of = (scope: api.ScopeType, id: string) => rows.find((r) => r.scope_type === scope && r.scope_id === id);
  return { rows, of, reload, available };
}

/** Pastille ronde « non lus » (99+), discrète si la discussion est en sourdine. */
export function UnreadBadge({ n, muted }: { n: number; muted?: boolean }) {
  if (!n) return null;
  const label = n > 99 ? '99+' : String(n);
  return (
    <View accessibilityLabel={L('{n} messages non lus', { n: label })} style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: muted ? t.surfaceAlt : t.primary }}>
      <Text style={{ color: muted ? t.muted : t.onPrimary, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/** Accès à la discussion de groupe (écran chargé à la demande). */
export function DiscussionCard({ scope, scopeId, name }: { scope: api.ScopeType; scopeId: string; name: string }) {
  const u = useGroupUnread();
  const r = u.of(scope, scopeId);
  if (u.available === null) return null;
  if (!u.available)
    return (
      <Card>
        <Row gap={10} style={{ alignItems: 'center' }}>
          <Ionicons name="chatbubbles-outline" size={22} color={t.muted} />
          <View style={{ flex: 1 }}>
            <H2>Discussion</H2>
            <Muted style={{ fontSize: 12 }}>Bientôt disponible pour vos groupes.</Muted>
          </View>
        </Row>
      </Card>
    );
  return (
    <Card
      accessibilityLabel={L('Ouvrir la discussion du groupe') + (r?.unread ? ' · ' + L('{n} messages non lus', { n: r.unread > 99 ? '99+' : r.unread }) : '')}
      onPress={() => router.push({ pathname: '/discussion', params: { scope, id: scopeId, name } })}
    >
      <Row gap={10} style={{ alignItems: 'center' }}>
        <Ionicons name="chatbubbles-outline" size={22} color={t.primary} />
        <View style={{ flex: 1 }}>
          <H2>Discussion</H2>
          <Muted style={{ fontSize: 12 }}>chiffré en transit, pas encore de bout en bout</Muted>
        </View>
        {r?.muted ? <Ionicons name="notifications-off-outline" size={16} color={t.muted} accessibilityLabel={L('En sourdine')} /> : null}
        <UnreadBadge n={r?.unread ?? 0} muted={r?.muted} />
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Row>
    </Card>
  );
}

/**
 * Accès à l'appel de groupe (écran et WebRTC chargés à la demande). Kill-switch serveur : tant que la migration
 * « appels » n'est pas appliquée, que calls.enabled est faux, ou que ce binaire n'a pas le module d'appel,
 * la carte affiche « Bientôt disponible ». Ne bloque jamais le reste de l'écran.
 */
export function CallCard({ scope, scopeId, name }: { scope: api.ScopeType; scopeId: string; name: string }) {
  const [av, setAv] = useState<CallAvailability | null>(null);
  const [live, setLive] = useState(0);
  useEffect(() => {
    let on = true;
    void callRights(scope, scopeId).then((r) => {
      if (!on) return;
      const a = r.offline ? ({ kind: 'hidden' } as const) : availability(r.rights, { missing: r.missing, nativeOk: callsSupported() });
      setAv(a);
      if (a.kind === 'ready') void callStatus(scope, scopeId).then((s) => on && setLive(s.count)).catch(() => {});
    });
    return () => {
      on = false;
    };
  }, [scope, scopeId]);
  if (!av || av.kind === 'hidden') return null;
  if (av.kind !== 'ready')
    return (
      <Card>
        <Row gap={10} style={{ alignItems: 'center' }}>
          <Ionicons name="call-outline" size={22} color={t.muted} />
          <View style={{ flex: 1 }}>
            <H2>Appel de groupe</H2>
            <Muted style={{ fontSize: 12 }}>{av.kind === 'soon' ? 'Bientôt disponible' : 'Indisponible avec vos réglages actuels.'}</Muted>
          </View>
        </Row>
      </Card>
    );
  return (
    <Card accessibilityLabel={L('Ouvrir l’appel du groupe')} onPress={() => router.push({ pathname: '/call', params: { scope, id: scopeId, name } })}>
      <Row gap={10} style={{ alignItems: 'center' }}>
        <Ionicons name={live ? 'call' : 'call-outline'} size={22} color={t.primary} />
        <View style={{ flex: 1 }}>
          <H2>Appel de groupe</H2>
          <Muted style={{ fontSize: 12 }}>
            {live ? L('Appel en cours · {n} personne(s)', { n: live }) + ' · ' : ''}
            {L(av.video ? 'Audio ou vidéo' : 'Audio')} · {L(LABEL_TRANSIT)}
          </Muted>
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Row>
    </Card>
  );
}

export function LivePanel({ scope, scopeId, canCompose = false }: { scope: api.ScopeType; scopeId: string; canCompose?: boolean }) {
  const { userId } = useAuth();
  const list = useLoad(() => api.liveSessions(scope, scopeId), [scope, scopeId]);
  const [title, setTitle] = useState('Zikr du soir');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Card>
      <H2>Zikr en direct</H2>
      <Muted>Récitez ensemble à distance : chacun compte sur son téléphone ou son compteur Bluetooth, le total s’affiche en direct.</Muted>
      <Spacer h={8} />
      {list.data?.map((s) => (
        <Button key={s.id} icon="radio-outline" title={L('Rejoindre : {x}', { x: s.title })} onPress={() => router.push(`/live/${s.id}`)} style={{ marginBottom: 8 }} />
      ))}
      {canCompose ? (
      <Row gap={8}>
        <View style={{ flex: 1 }}>
          <Field label="Nouvelle session" value={title} onChangeText={setTitle} />
        </View>
        <Button
          small
          title="Lancer"
          icon="play"
          loading={busy}
          onPress={async () => {
            if (!userId || !title.trim()) return;
            setBusy(true);
            try {
              const id = await api.startSession(scope, scopeId, userId, { title: title.trim() });
              router.push(`/live/${id}`);
            } catch (e) {
              setErr(api.frError(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </Row>
      ) : null}
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
    </Card>
  );
}

export const KINDS = [
  { value: 'bravo', label: 'Bravo', text: 'Bravo, machā’Allāh ! Continue ainsi.' },
  { value: 'dua', label: 'Du‘a', text: 'Qu’Allah te bénisse et facilite tes affaires.' },
  { value: 'rappel', label: 'Rappel', text: 'Petit rappel affectueux pour ton wird du jour.' },
  { value: 'salam', label: 'Salām', text: 'As-salāmu ‘alaykum, je pense à toi.' },
];

/** Encouragements privés (jamais publics, jamais de compteur). */
export function EncouragementsPanel({ scope, scopeId, recipients: allRecipients }: { scope: api.ScopeType; scopeId: string; recipients: { userId: string; name: string }[] }) {
  const { userId } = useAuth();
  const list = useLoad(() => api.listEncouragements(scope, scopeId), [scope, scopeId]);
  const blocks = useLoad(() => api.listBlocks(), [scope, scopeId]);
  const blocked = new Set((blocks.data ?? []).map((b) => b.blocked_id));
  const recipients = allRecipients.filter((r) => !blocked.has(r.userId));
  const [to, setTo] = useState<string | null>(null);
  const [kind, setKind] = useState('bravo');
  const [body, setBody] = useState(KINDS[0].text);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameOf = (id: string) => (id === userId ? L('Moi') : (allRecipients.find((r) => r.userId === id)?.name ?? L('Membre')));
  return (
    <Card>
      <H2>Encouragements</H2>
      <Muted>Messages privés et bienveillants, visibles seulement par l’expéditeur et le destinataire (et les parents pour les enfants).</Muted>
      <Muted style={{ fontSize: 12 }}>Chiffrés en transit, accessibles aux seuls membres concernés (pas encore de chiffrement de bout en bout). Pas de liens.</Muted>
      <Spacer h={8} />
      {recipients.length ? (
        <>
          <Row wrap gap={6}>
            {recipients.map((r) => (
              <Chip key={r.userId} label={r.name} active={to === r.userId} onPress={() => setTo(r.userId)} />
            ))}
          </Row>
          <Spacer h={8} />
          <Row wrap gap={6}>
            {KINDS.map((k) => (
              <Chip
                key={k.value}
                label={k.label}
                active={kind === k.value}
                onPress={() => {
                  setKind(k.value);
                  setBody(k.text);
                }}
              />
            ))}
          </Row>
          <Spacer h={8} />
          <Field label="Message" value={body} onChangeText={setBody} maxLength={500} multiline />
          {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
          <Button
            small
            icon="heart-outline"
            title="Envoyer"
            disabled={!to || !body.trim()}
            loading={busy}
            onPress={async () => {
              if (!userId || !to) return;
              setBusy(true);
              try {
                await api.sendEncouragement(scope, scopeId, userId, to, kind, body.trim());
                setErr(null);
                setTo(null);
                void list.reload();
              } catch (e) {
                setErr(api.frError(e));
              } finally {
                setBusy(false);
              }
            }}
          />
        </>
      ) : (
        <Muted>Aucun destinataire possible pour l’instant.</Muted>
      )}
      {list.data?.length ? (
        <View style={{ marginTop: 12 }}>
          {list.data.slice(0, 15).map((e) => {
            const unread = e.recipient_id === userId && !e.read_at;
            const fromOther = e.sender_id !== userId;
            return (
              <View key={e.id} style={{ marginBottom: 8 }}>
                <Muted style={{ fontSize: 12 }}>
                  {nameOf(e.sender_id)} → {nameOf(e.recipient_id)} · {new Date(e.created_at).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' })}
                </Muted>
                <Text style={{ color: t.text, fontWeight: unread ? '700' : '400' }}>{e.body}</Text>
                <Row wrap gap={4}>
                  {unread ? (
                    <Button
                      small
                      variant="ghost"
                      icon="checkmark"
                      title="Marquer comme lu"
                      accessibilityLabel={L('Marquer comme lu le message de {name}', { name: nameOf(e.sender_id) })}
                      onPress={() => void api.markRead(e.id).then(list.reload).catch(() => {})}
                    />
                  ) : null}
                  {fromOther ? (
                    <ReportButton
                      target="message"
                      targetId={e.id}
                      scope={scope}
                      scopeId={scopeId}
                      canBlock
                      who={nameOf(e.sender_id)}
                      onDone={() => (void list.reload(), void blocks.reload())}
                    />
                  ) : null}
                </Row>
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const REASONS: { value: api.ReportReason; label: string }[] = [
  { value: 'harassment', label: 'Harcèlement' },
  { value: 'spam', label: 'Spam' },
  { value: 'hate', label: 'Haine' },
  { value: 'sexual', label: 'Contenu sexuel' },
  { value: 'violence', label: 'Violence ou menace' },
  { value: 'self_harm', label: 'Personne en danger' },
  { value: 'impersonation', label: 'Usurpation d’identité' },
  { value: 'child_safety', label: 'Sécurité d’un enfant' },
  { value: 'other', label: 'Autre' },
];

/** Contact de la modération (adresse lue sur le serveur). */
export function ModerationContact() {
  const [mail, setMail] = useState(api.MODERATION_EMAIL_FALLBACK);
  useEffect(() => {
    void api.moderationContact().then(setMail);
  }, []);
  return (
    <Button
      small
      variant="ghost"
      icon="mail-outline"
      title={L('Écrire à la modération : {m}', { m: mail })}
      accessibilityLabel={L('Écrire à la modération par e-mail')}
      onPress={() => void Linking.openURL('mailto:' + mail + '?subject=' + encodeURIComponent(L('Zikru – modération'))).catch(() => {})}
    />
  );
}

/** Bouton « Signaler » qui ouvre le choix du motif ; bloque la personne si demandé (côté serveur, dans les deux sens). */
export function ReportButton({
  target,
  targetId,
  scope,
  scopeId,
  canBlock,
  who,
  label = 'Signaler',
  onDone,
}: {
  target: api.ReportTarget;
  targetId: string;
  scope?: api.ScopeType;
  scopeId?: string;
  /** Proposer de bloquer l'auteur en même temps. */
  canBlock?: boolean;
  /** Nom affiché (pour les lecteurs d'écran). */
  who?: string;
  label?: string;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<api.ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(!!canBlock);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (sent) return <Muted style={{ fontSize: 12 }}>Merci, signalement envoyé à la modération.</Muted>;
  if (!open)
    return (
      <Button
        small
        variant="ghost"
        icon="flag-outline"
        title={label}
        accessibilityLabel={who ? L('Signaler {name}', { name: who }) : L(label)}
        onPress={() => setOpen(true)}
      />
    );
  return (
    <View style={{ marginTop: 6, padding: 10, borderRadius: 12, backgroundColor: t.surfaceAlt, width: '100%' }}>
      <Text style={{ color: t.text, fontWeight: '700' }}>Pourquoi signalez-vous ?</Text>
      <Spacer h={6} />
      <Row wrap gap={6}>
        {REASONS.map((r) => (
          <Chip key={r.value} label={r.label} active={reason === r.value} onPress={() => setReason(r.value)} />
        ))}
      </Row>
      <Field label="Précisions (facultatif)" value={details} onChangeText={setDetails} maxLength={1000} multiline />
      {canBlock ? <Toggle label="Bloquer aussi cette personne" hint="Vous ne verrez plus ses messages et elle ne pourra plus vous écrire." value={block} onChange={setBlock} /> : null}
      {reason === 'self_harm' || reason === 'child_safety' ? (
        <Notice tone="warning" title="En cas de danger immédiat" text="Appelez les secours : 112 (Europe), 117 police et 147 aide aux jeunes (Suisse)." />
      ) : null}
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
      <Row gap={8}>
        <Button
          small
          icon="flag"
          title="Envoyer le signalement"
          disabled={!reason}
          loading={busy}
          onPress={async () => {
            if (!reason) return;
            setBusy(true);
            try {
              await api.reportContent(target, targetId, reason, { details, scope, scopeId, block: !!canBlock && block });
              setSent(true);
              onDone?.();
            } catch (e) {
              setErr(api.frError(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button small variant="ghost" title="Annuler" onPress={() => setOpen(false)} />
      </Row>
      <ModerationContact />
    </View>
  );
}

/** Bouton « Bloquer » (avec confirmation). */
export function BlockButton({ userId, name, onDone }: { userId: string; name: string; onDone?: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <View>
      <Button
        small
        variant="ghost"
        icon="ban-outline"
        title="Bloquer"
        accessibilityLabel={L('Bloquer {name}', { name })}
        onPress={() =>
          confirmAsk(L('Bloquer {name} ?', { name }), 'Vous ne verrez plus ses messages et elle ne pourra plus vous écrire. Elle n’est pas prévenue. Vous pourrez débloquer dans Communauté.', 'Bloquer', () =>
            void api.blockUser(userId).then(() => onDone?.()).catch((e) => setErr(api.frError(e))),
          )
        }
      />
      {err ? <Muted style={{ color: t.danger }}>{err}</Muted> : null}
    </View>
  );
}

/** Personnes bloquées (Communauté). */
export function BlockedList() {
  const { userId } = useAuth();
  const list = useLoad(() => (userId ? api.listBlocks() : Promise.resolve([] as api.Block[])), [userId]);
  if (!list.data?.length) return null;
  return (
    <Card>
      <H2>Personnes bloquées</H2>
      <Muted>Elles ne peuvent plus vous écrire et vous ne voyez plus leurs messages.</Muted>
      {list.data.map((b) => (
        <Row key={b.blocked_id} style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={{ color: t.text, flex: 1 }}>{b.blocked_name || L('Membre')}</Text>
          <Button
            small
            variant="ghost"
            title="Débloquer"
            accessibilityLabel={L('Débloquer {name}', { name: b.blocked_name || L('Membre') })}
            onPress={() => userId && void api.unblockUser(userId, b.blocked_id).then(list.reload).catch(() => {})}
          />
        </Row>
      ))}
      <ErrorNote error={list.error} onRetry={list.reload} />
    </Card>
  );
}
