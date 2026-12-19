# Relais Quran Foundation

Le secret OAuth2 ne va pas dans l’application. `supabase/functions/qf-relay/` fait l’échange `client_credentials`, garde le jeton en mémoire, et ne proxifie que les lectures dont Zikru a besoin (chapitres, versets d’une sourate avec traductions, fichiers audio de récitation, tafsirs, listes de ressources).

Ce fichier n’est pas déployé par le changement de code. Aucune migration Supabase n’est appliquée.

## 1. Identifiants (Mohamed)

1. Ouvrir la [Developer Console](https://api-docs.quran.foundation) de Quran Foundation et créer une application **Backend / server** avec le flux **Client Credentials**.
2. Une application mobile ou le site ne reçoit pas de `client_secret`. Seul le serveur en a un.
3. Noter le `client_id` et le `client_secret` (montré une fois) pour **prelive** et pour **production**.
4. Prelive ne contient que les sourates 1 et 2. La production, pour les lectures par défaut, couvre les 114 sourates sans attente d’approbation manuelle.
5. Les nouveaux identifiants Backend demandent des portées fines (`content.quran.read`, `content.translations.read`, `content.tafsirs.read`, `content.audio.read`, `content.metadata.read`). Un ancien secret qui a encore la portée `content` est aussi accepté : le relais réessaie avec `scope=content` si la première demande est refusée.

Les URL (documentation « OAuth2 Quickstart », relue le 10 décembre 2026) :

| `QF_ENV` | Jeton | API |
|---|---|---|
| `prelive` | `https://prelive-oauth2.quran.foundation/oauth2/token` | `https://apis-prelive.quran.foundation` |
| `production` | `https://oauth2.quran.foundation/oauth2/token` | `https://apis.quran.foundation` |

En-têtes de chaque lecture : `x-auth-token` et `x-client-id`. Le jeton dure 3600 secondes. Il n’y a pas de `refresh_token` : le relais en redemande un avant l’échéance, et une fois après un 401.

## 2. Secrets Supabase

Dans le projet Supabase déjà utilisé par l’app (pas depuis cet agent) :

```bash
supabase secrets set QF_CLIENT_ID=… QF_CLIENT_SECRET=… QF_ENV=production
```

`QF_ENV` vaut `prelive` ou `production`. Sans variable, le relais reste en prelive.

Ne pas coller le secret dans le dépôt, dans `eas.json`, ni dans une variable `EXPO_PUBLIC_`.

## 3. Déployer la fonction

Depuis la racine du dépôt, avec la CLI Supabase déjà reliée au projet :

```bash
supabase functions deploy qf-relay --no-verify-jwt
```

`verify_jwt` est désactivé parce que la lecture et l’écoute restent ouvertes sans compte. La fonction limite le débit (90 requêtes par minute et par adresse) et refuse tout chemin qui n’est pas une lecture listée. Les origines CORS autorisées sont l’absence d’origine (application native), `http://localhost:*`, `https://mohamadalhabib92.github.io`, et `https://app.zikru.app`.

L’app appelle `{EXPO_PUBLIC_SUPABASE_URL}/functions/v1/qf-relay?path=/content/api/v4/…`. On peut remplacer cette adresse avec `EXPO_PUBLIC_QF_RELAY_URL` si le relais est ailleurs.

## 4. Ce que l’app met en cache

Pas de base Quran Foundation dans le paquet. Le cache (`qf-sync-at`, `qf-catalog`, `qf-tr-*`, `qf-audio-*`, `qf-tafsir-91-*`) est sur l’appareil, dans le même stockage que les autres caches, effacé par « Effacer toutes les données ». Au lancement, si le dernier succès a plus de 7 jours, le catalogue est redemandé. Une sourate ou un audio plus vieux que 7 jours est redemandé à l’ouverture s’il y a du réseau. Sinon l’exemplaire déjà là reste affiché.

Les fichiers audio hors ligne vont dans le cache privé (`Cache/quran-audio` sur iPhone, hors sauvegarde iCloud), comme avant.

## 5. Vérifier

```bash
curl -sS "$SUPABASE_URL/functions/v1/qf-relay?path=/content/api/v4/chapters" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY"
```

La réponse doit lister les chapitres. Un chemin hors liste répond 403. Sans les secrets, la fonction répond 503 `not_configured`.
