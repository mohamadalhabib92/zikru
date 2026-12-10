# Zikru Premium — annuel et à vie

Décision de Mohamed, 10 décembre 2026. Ceci remplace le modèle « 15 CHF à vie seulement ».

Aucun build, aucune soumission, aucune migration appliquée au serveur hébergé depuis ce document.

## Produits

| Produit | Identifiant | Type | Prix de référence (Suisse) |
|---|---|---|---|
| Annuel | `ch.mohamadba.zikru.premium.annual` | Abonnement auto-renouvelable, 1 an | 12 CHF |
| À vie | `ch.mohamadba.zikru.premium.lifetime` | Non consommable | 29 CHF |

L’identifiant à vie **ne change pas**. L’app n’a pas encore été publiée : il n’y a pas d’acheteurs à 15 CHF à migrer. Un achat sandbox ou TestFlight de ce même produit reste Premium, sans traitement à part.

Les prix affichés dans l’app viennent de StoreKit (`displayPrice`). 12 et 29 ne sont pas écrits sur l’écran d’achat. Ils servent à la fiche App Store et au fichier d’essai local.

## Ce que Premium ouvre

Créer ses zikrs, créer des groupes, les appels, l’enseignement, le texte de leçon partagé, l’import par reconnaissance de texte. Chaque personne dans un appel ou une leçon doit avoir Premium (à vie, ou année encore ouverte, ou antériorité).

Mémoriser une sourate autre qu’Al-Fatiha (1) et le juz’ ‘Amma (sourates 78 à 114) demande aussi Premium. Al-Fatiha et le juz’ ‘Amma restent gratuits, avec tous les outils. Lire et écouter le Coran reste gratuit pour toutes les sourates.

Une sourate 2 à 77 déjà commencée en TestFlight garde ses cartes. L’écran devient lecture seule jusqu’à Premium, puis la note reprend sur les mêmes cartes. Rien n’est effacé.

Rejoindre un groupe, la discussion, les horaires, la qibla, le Coran, l’adhan et le tasbih restent gratuits. Le compteur de la montre reste gratuit. La montre n’a pas d’écran de mémorisation.

## Droit

Premium est ouvert si l’un de ces cas est vrai :

- achat à vie (`ch.mohamadba.zikru.premium.lifetime`), y compris un achat sandbox ou TestFlight déjà sur l’appareil ;
- abonnement annuel encore avant sa date de fin ;
- période de grâce Apple, ou nouvelle tentative de paiement (`billing retry`) : l’accès reste ouvert ;
- antériorité déjà constatée sur l’appareil (zikr ou groupe créé avant le verrou).

Hors ligne, le cache reste. Un « non détenu » juste après un achat (moins d’une minute) ne retire pas le droit. Un remboursement confirmé plus tard retire l’achat, pas l’antériorité. Un abonnement expiré, sans grâce et sans nouvelle tentative, ne donne plus le droit. Un achat à vie n’est pas remplacé par un abonnement.

La montre reçoit le drapeau dans l’instantané du tasbih déjà écrit dans le groupe d’apps existant. Le groupe `group.com.vibecode.zikru-76mpdv` n’est pas modifié. La télé relit les deux produits avec le même identifiant Apple. Le Mac est la même app iPad : le même cache.

Le serveur connaît déjà `valid_until`. Une ligne à vie sans date de fin reste. Une ligne annuelle avec une date passée ne compte plus. Aucune migration hébergée n’est appliquée ici. Le verrou `premium_creation_gate` reste false tant que les achats vérifiés n’écrivent pas `user_entitlements`.

## Textes qui parlaient de 15 CHF

Remplacés par le nouveau modèle (prix StoreKit dans l’app, 12 et 29 seulement dans la fiche et ce document) :

- `src/app/premium.tsx`
- `src/app/terms.tsx`
- `src/app/about.tsx`
- `src/components/tv/ui.tsx`
- `src/lib/ui-strings-premium.ts`
- `src/lib/ui-strings-about.ts`
- `src/lib/privacy-policy.ts` (français, anglais, arabe)
- `store/ios-metadata.md`
- `docs/premium-iap.md`
- `fastlane/metadata/{fr-FR,en-GB,de-DE,ar-SA,it}/description.txt`, `promotional_text.txt`, `release_notes.txt`

Le texte sur la Mauritanie reste sur l’écran À propos. Il n’est pas sur l’écran d’achat.

## Essai local (StoreKit)

Fichier : `store/ZikruPremium.storekit`. Les deux produits y sont, à 12 CHF et 29 CHF, pour le simulateur seulement.

1. Générer le projet iOS si besoin (`npx expo prebuild --platform ios`), sans le committer.
2. Ouvrir le `.xcworkspace` dans Xcode.
3. Scheme → Edit Scheme → Run → Options → StoreKit Configuration → `store/ZikruPremium.storekit`.
4. Lancer sur le simulateur. Ouvrir Zikru Premium.
5. Le bouton annuel est en premier. Le bouton à vie est en dessous. Les deux prix viennent du fichier, pas d’un nombre écrit dans l’écran.
6. Acheter l’année : Premium s’ouvre. Dans le fichier de configuration, on peut faire expirer l’abonnement : l’accès tombe, sauf si une grâce ou une nouvelle tentative est cochée dans le test.
7. Acheter à vie : Premium reste, même si l’année est ensuite expirée dans le test.
8. Restaurer les achats ramène le même droit. Gérer l’abonnement ouvre la page Apple des abonnements.
9. Expo Go ne charge pas ce fichier. Il faut un build de développement local. Ne pas lancer `eas build` ni `eas submit` pour cet essai.

## Mémorisation — essai sans achat

`isMemorizationFree` est dans `src/lib/hifz-access.ts`. `node scripts/test-hifz-access.mjs` vérifie : 1, 78 et 114 libres ; 2 et 77 fermées ; Premium ouvre tout.

Sur l’app, sans Premium : sourate 1 ou 78, Commencer, Répéter, Nktub et le rappel écrivent les cartes. Sourate 2 ou 77 : un cadenas et une feuille calme, sans note écrite. Les cartes déjà là restent dans la liste. Écouter et Lecture restent ouverts sur la sourate 2. Avec Premium, les mêmes cartes se notent à nouveau.

## App Store Connect — à faire par Mohamed

Ne pas soumettre tant que ces cases ne sont pas faites.

- [ ] Paid Apps Agreement signé, banque et fiscalité à jour.
- [ ] Créer un **groupe d’abonnements** « Zikru Premium ».
- [ ] Produit **abonnement** : identifiant `ch.mohamadba.zikru.premium.annual`, durée 1 an, renouvellement automatique, palier Suisse **12 CHF** (le palier Apple le plus proche si 12 n’existe pas tel quel). Nom et description en français et en anglais. Pas d’essai gratuit tant qu’il n’est pas décidé.
- [ ] Produit **non consommable** : réutiliser `ch.mohamadba.zikru.premium.lifetime` (ne pas en créer un second). Prix Suisse **29 CHF**. Les achats sandbox déjà faits sur cet identifiant restent reconnus.
- [ ] Les deux produits disponibles dans les pays voulus. La Suisse est le palier de référence.
- [ ] Capture d’examen : l’écran Premium avec les deux options, le prix StoreKit, Restaurer, Gérer l’abonnement, le texte de renouvellement, les liens conditions et confidentialité. Sans le texte Mauritanie.
- [ ] Confidentialité : Purchases / Purchase History, lié à l’utilisateur = Non, suivi = Non.
- [ ] Compte sandbox pour l’essai TestFlight, après un build décidé à part.
