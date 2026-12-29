# Modération des communautés (familles et cercles)

État au 30.10.2026. Le traitement se fait à la main par l'équipe Zikru, dans le tableau de bord Supabase (éditeur SQL, rôle service). Aucune donnée de signalement n'est lisible par les autres membres.

## Ce que voit l'utilisateur

- **Signaler** : messages, membres, cercles, sessions en direct. Motifs : spam, harcèlement, haine, contenu sexuel, violence, danger pour soi (`self_harm`), usurpation, sécurité d'un enfant (`child_safety`), autre. Une précision libre (1000 caractères). L'app propose de bloquer l'auteur en même temps.
- Pour `self_harm` et `child_safety`, l'app affiche les numéros d'urgence (112, police 117, Pro Juventute 147 pour les jeunes en Suisse). Le signalement ne remplace pas un appel.
- **Bloquer** : réciproque et imposé par le serveur. Ni l'un ni l'autre ne peut écrire à l'autre, et les messages déjà échangés disparaissent des deux côtés. La personne bloquée n'est pas prévenue. Le blocage ne masque pas les compteurs des sessions en direct ni la liste des membres (limite connue).
- **Contact** : `moderation.contact_email` dans `app_config` (contact public : `contact@zikru.app`), affiché dans l'onglet Communautés et sur chaque cercle. L’app n’affiche plus d’adresse personnelle.

## File d'attente

```sql
-- Signalements ouverts, du plus ancien au plus récent (snapshot = copie figée du contenu au moment du signalement)
select * from private.moderation_queue;

-- Prendre en charge
update public.reports set status = 'reviewing' where id = '<report_id>';

-- Clore : 'actioned' (mesure prise) ou 'dismissed' (rien à faire)
update public.reports set status = 'actioned', resolution = 'message supprimé, avertissement', handled_at = now() where id = '<report_id>';
```

Les signalements en double (même personne, même cible, signalement encore ouvert) sont fusionnés. Limite : 20 signalements et 50 blocages par jour et par personne (`rate.report`, `rate.block`).

## Mesures possibles

```sql
-- Supprimer un message signalé
delete from public.encouragements where id = '<target_id>';

-- Suspendre un compte (ne peut plus écrire, créer, inviter, rejoindre ni lancer de session)
insert into private.user_suspensions (user_id, until, reason) values ('<user_id>', now() + interval '7 days', 'harcèlement — signalement <report_id>')
on conflict (user_id) do update set until = excluded.until, reason = excluded.reason;
-- Sans échéance : until = null. Lever : delete from private.user_suspensions where user_id = '<user_id>';

-- Retirer quelqu'un d'un cercle
delete from public.circle_members where circle_id = '<circle_id>' and user_id = '<user_id>';
```

Pour `child_safety` : conserver le snapshot, ne rien supprimer avant d'avoir décidé s'il faut le transmettre aux autorités (en Suisse : fedpol / police cantonale), puis suspendre le compte.

## Filtre de contenu de base

Il s'applique aux encouragements, aux noms (cercles, familles, membres) et aux titres de session. Le texte est normalisé : minuscules, accents latins retirés, espaces compactés. Un terme n'est reconnu que s'il forme un mot entier.

```sql
select * from private.blocked_terms order by lang, term;          -- liste de départ courte, à relire
insert into private.blocked_terms (term, lang, note) values ('exemple', 'fr', 'raison');
delete from private.blocked_terms where term = 'exemple';
update public.app_config set value = 'false' where key = 'filter.enabled';   -- couper le filtre
update public.app_config set value = '"minors"' where key = 'filter.links';  -- liens refusés seulement si un mineur est concerné ("all" | "minors" | "off")
```

## Réglages (`public.app_config`, sans publier l'app)

| Clé | Défaut | Rôle |
|---|---|---|
| `limits.free.max_group_members_created` | (absent → `plan_limits` = 4) | Personnes par cercle créé par un compte gratuit, créateur inclus |
| `max_group_members_hard` | 500 | Plafond technique absolu |
| `rate.message` / `rate.message_burst` | 30/h, 6/min | Encouragements |
| `rate.session_create` | 6/h | Sessions en direct |
| `rate.invite_create` / `rate.invite_attempt` | 20/h, 30/h | Invitations créées / essais de code |
| `live.max_rate` / `live.burst` | 15/s, 200 | Garde-fou du compteur en direct |
| `retention.*` | voir DPIA | Durées de conservation (purge quotidienne `zikru-purge-expired`, 03:15 UTC) |
| `moderation.contact_email` | contact@zikru.app | Contact affiché |

Format d'un débit : `{"max": n, "window_s": s}`.

## Ce qui manque

- Pas d'alerte e-mail à l'arrivée d'un signalement : il faut consulter la file régulièrement. Délai cible à fixer.
- Pas d'outil de modération dans l'app ; les fondateurs et modérateurs de cercle peuvent seulement retirer un membre.

## Passe 5 — discussion de groupe (01.11.2026, migration en attente d'approbation)

- Chaque message de discussion (cercle ou famille) se signale depuis son menu (« Signaler », cible `group_message`) ; le signalement garde un **instantané** du texte, même si l'auteur le supprime ensuite. On peut aussi **bloquer** l'auteur (ses messages disparaissent pour soi ; le signalement reste possible après le blocage).
- **Suppression pour tous** : l'auteur, ou le fondateur / un modérateur du cercle, ou un parent dans une famille. Une suppression faite par un modérateur est tracée dans `private.moderation_actions` (qui, quand, quel message) ; le texte est effacé côté groupe.
- **Sourdine** par discussion (`set_group_muted`) : pas de notifications, pastille grise.
- Filtre de base (`ZKF01`) appliqué aux messages ; liens refusés en famille (protection des enfants), autorisés dans les cercles d'adultes.
- Limite de débit (`ZKR01`) et suspensions existantes appliquées à la discussion.
- Conservation : messages **365 jours**, puis purge (`purge_expired`).
- À décider (Mohamed) : délai de traitement cible des signalements (proposition 24 h), liste des termes bloqués à relire, liste de réactions éventuelles.

## Passe 6 — file de modération de l'équipe + push des discussions (01.11.2026, migration NON appliquée)

Migration `supabase/migrations/20261101200000_passe6_moderation_push.sql` (dépend de la passe 5, **aucune des deux n'est appliquée en production**). Tests : `supabase/tests/passe6_moderation_push_test.sql` (PGlite, `npm test`).

**File de modération** (écran `/moderation`, lien dans Réglages visible seulement pour le rôle serveur `moderator` ou `admin` de la passe 1, `private.app_roles`) :
- `moderation_queue_list(statut, limite)` : signalements de toute la plateforme, triés par priorité (`child_safety`, puis `self_harm` / `violence`, puis le reste), avec instantané du contenu et nombre de signalements visant le même compte. **L'identité de la personne qui signale n'est jamais renvoyée** (pas de colonne `reporter_id`).
- `moderation_set_status` : en cours d'examen / traité / classé sans suite, avec note de décision facultative (≤ 1000 caractères).
- `platform_delete_group_message` : efface un message signalé pour tout le groupe ; une copie est gardée dans `private.moderation_actions`.
- Toutes les décisions sont journalisées (`private.moderation_actions` : qui, quand, avant/après).
- Les modérateurs **de cercle** n'ont pas accès à la file plateforme (testé).
- Donner le rôle : `insert into private.app_roles(user_id, role) values ('YOUR_USER_UUID','moderator');` — à faire par Mohamed, après application de la migration.

**Push des messages de groupe** (code seulement) :
- Table `device_push_tokens` (jeton Expo, plateforme, langue) : l'app ne peut ni relire le jeton ni écrire directement ; `register_push_token` / `unregister_push_token` seulement, débit limité (20/jour).
- `group_push_recipients` (service_role uniquement) : exclut l'auteur, les personnes bloquées dans les deux sens, les discussions en sourdine, les mineurs dans les cercles, les enfants dont le réglage parental est « aucune discussion », et respecte les paires autorisées en famille.
- Edge Function `push-group-message` (**non déployée**) : la notification contient **seulement le nom du groupe** et « Nouveau message » dans la langue de l'appareil ; jamais le texte, jamais l'auteur. Les jetons refusés par Expo (`DeviceNotRegistered`) sont désactivés.
- Purge des jetons inactifs depuis 90 jours : `private.purge_push_tokens()` (non planifiée).
- À créer par Mohamed avant activation : secret `PUSH_WEBHOOK_SECRET=YOUR_PUSH_WEBHOOK_SECRET`, (optionnel) `EXPO_ACCESS_TOKEN=YOUR_EXPO_ACCESS_TOKEN`, webhook de base de données sur INSERT `public.group_messages` → la fonction avec l'en-tête `x-push-secret`, planification de `purge_push_tokens`, identifiants APNs/FCM dans EAS, puis build natif avec `EXPO_PUBLIC_GROUP_PUSH=1`.
