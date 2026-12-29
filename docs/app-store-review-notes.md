# Notes de révision App Store — Zikru

À coller dans App Store Connect › Notes pour l’équipe de révision. Rien n’a été soumis. Aucun mot de passe n’est écrit ici.

Bundle : `com.vibecode.zikru-76mpdv`. Version marketing : 1.0.30.

## Accès démonstration (règle 2.1)

L’app fonctionne sans compte : horaires, qibla, tasbih, Coran, adhan.

La Communauté demande une connexion. Les comptes ordinaires reçoivent un code par e-mail. Le compte de démonstration se connecte **sans boîte e-mail** :

1. Ouvrir Communauté › Connexion.
2. Saisir l’e-mail de démonstration indiqué dans App Store Connect (champ réservé, hors de ce dépôt).
3. Saisir le mot de passe indiqué dans App Store Connect. Ce mot de passe n’est pas dans l’app ni dans le dépôt.
4. Le cercle « Cercle de démonstration » est déjà rempli (fondateur + un membre, un objectif).

Ce mot de passe ne fonctionne que pour cet e-mail. Les autres comptes restent en code à usage unique. Préparation locale, non appliquée ici : `docs/app-store-review-notes.md` et `scripts/prepare-review-demo.mjs`. Mohamed crée les comptes Auth, pose le mot de passe hors dépôt, puis valide `private.seed_review_demo`.

Contact révision : à compléter par Mohamed (nom, téléphone, e-mail).

## Signalement et blocage (règle 1.2)

Dans un cercle ou une famille : ouvrir un message › Signaler. Motifs : spam, harcèlement, haine, contenu sexuel, violence, danger, usurpation, sécurité d’un enfant, autre. L’app propose de bloquer en même temps. Le blocage est réciproque. Contact publié : mohamadalhabib@live.com (Communauté et politique de confidentialité).

## Suppression du compte (règle 5.1.1)

Communauté › **Supprimer mon compte**. L’effacement part tout de suite. Les consentements (compte, météo, Bilal) se retirent dans Réglages › Confidentialité.

La localisation, le Bluetooth, le micro, l’appareil photo et les photos sont facultatifs. Un refus laisse le reste de l’app utilisable (ville saisie à la main, tasbih à l’écran).

## Bilal

Bilal est un assistant facultatif. Rien n’est envoyé avant un consentement explicite. On peut le désactiver dans Réglages › Confidentialité. Pas de fatwa : l’app renvoie vers un imam ou les secours.

## Bluetooth sans matériel externe (règle 2.1)

Le Bluetooth lit les appuis d’un compteur de dhikr compatible. Sans compteur, l’écran Tasbih compte au toucher. Une simulation est disponible sur l’écran du compteur. Aucun matériel n’est exigé pour terminer la révision.

`UIBackgroundModes` : `audio` (récitation et adhan) et `bluetooth-central` (reconnexion et restauration CoreBluetooth déjà dans le code). La fiabilité du comptage écran verrouillé sur un iPhone réel reste à confirmer par Mohamed.

## Achats et restauration (règles 3.1.1 et 3.1.2)

Produit non consommable, à vie, pas un abonnement : `ch.mohamadba.zikru.premium.lifetime`. Prix : 15 CHF, affiché par StoreKit. Premium débloque seulement la création d’un zikr personnel et d’un groupe. Le téléchargement, la prière, le Coran, le tasbih et le fait de rejoindre un groupe restent gratuits.

Écran Premium : prix localisé, **Restaurer les achats**, liens confidentialité et conditions. Compte sandbox : `docs/premium-iap.md`. Aucun paiement sur le web.

Le reçu StoreKit reste sur l’appareil. Il n’est pas envoyé aux serveurs Zikru. L’historique d’achats n’est donc pas une donnée collectée.

## Métadonnées (règle 2.3)

Les textes de fiche décrivent l’iPhone et l’iPad. Ils ne présentent pas une plateforme ni un accessoire comme déjà disponibles s’ils ne le sont pas dans cette soumission. Les autorisations iOS disent l’usage réel, en français, anglais et arabe (`locales/`).

## Build

Expo SDK 58. `eas.json` épingle `ios.image` à `sdk-58` (Xcode 26 minimum ; Apple depuis le 28 avril 2026). Au moment du build, confirmer dans les journaux EAS (« Spin up build environment ») l’image réellement prise : l’alias `sdk-58` suit la documentation Expo du jour.
