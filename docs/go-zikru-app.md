# go.zikru.app — invitations de cercle

Ce dossier `web/go/` est prêt à être hébergé. Rien n’est publié ici : pas de DNS, pas d’hébergement.

## Pourquoi un sous-domaine

`zikru.app` est chez Shopify, qui ne sert pas forcément `/.well-known/`. Les fichiers Apple et Android doivent être à la racine de `go.zikru.app` :

- `https://go.zikru.app/.well-known/apple-app-site-association` (sans extension, `Content-Type: application/json`)
- `https://go.zikru.app/.well-known/assetlinks.json`
- `https://go.zikru.app/c/CODE` doit afficher `index.html`

## iOS

Ne pas activer Associated Domains sur les builds de production tant que les profils ne sont pas régénérés. La variable `ZIKRU_ASSOCIATED_DOMAINS=1` ajoute `applinks:go.zikru.app`. Équipe `Y9XF9RY2BU`, bundle `com.vibecode.zikru-76mpdv`.

En attendant, la page propose « Ouvrir dans l’app » avec `zikru://join?code=`.

## Android

L’intent-filter `autoVerify` vise `go.zikru.app` et le package `ch.mohamadba.zikru`. Remplacer `REPLACE_WITH_PLAY_APP_SIGNING_SHA256` par l’empreinte SHA-256 du certificat de signature Play. Ne pas inventer cette empreinte.

## Étapes pour Mohamed

1. Créer le DNS de `go.zikru.app` et y déposer `web/go/`.
2. Copier l’empreinte Play dans `assetlinks.json`.
3. Quand les profils peuvent être régénérés, builder avec `ZIKRU_ASSOCIATED_DOMAINS=1`.
