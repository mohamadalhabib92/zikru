# Zikru — fiche App Store (brouillon)

> Brouillon à recopier dans App Store Connect. Rien n'a été soumis.

| Champ | Valeur |
|---|---|
| Nom (≤ 30) | Zikru – Prière, Qibla, Tasbih (29 car.) |
| Sous-titre (≤ 30) | Prière, qibla et tasbih (23 car.) |
| Bundle ID | `com.vibecode.zikru-76mpdv` |
| SKU proposé | `zikru-ios-001` |
| Projet EAS | `92e1bb51-c48f-41ed-9131-13a6ed6bdb22` (compte habib548) |
| Version / build | 1.0.0 / numéro de build géré par EAS (remote, autoIncrement) |
| Langue principale | Français |
| Catégorie principale | Style de vie (Lifestyle) |
| Catégorie secondaire | Référence (Reference) |
| Prix | Gratuit |
| URL de confidentialité | https://mohamadalhabib92.github.io/zikru/privacy/ |
| URL d'assistance | https://mohamadalhabib92.github.io/zikru/support/ |
| URL marketing | https://mohamadalhabib92.github.io/zikru/ |
| Copyright | 2026 Mohamed El Habib Ba |
| Appareils | iPhone + iPad (supportsTablet) |
| Chiffrement | Aucun chiffrement non exempté (ITSAppUsesNonExemptEncryption = false) |

## Texte promotionnel (≤ 170)
Ramadan, Coran, adhkar et tasbih. Horaires hors ligne, qibla, compteurs Bluetooth. Sans publicité. Premium : 12 CHF par an, ou 29 CHF à vie.

## Mots-clés (≤ 100, séparés par des virgules)
`ramadan,coran,adhkar,tasbih,prière,qibla,dhikr,adhan,hijri,sans pub` (70 car.)

## Description — FR
Zikru, votre compagnon spirituel au quotidien.

• Horaires de prière calculés sur l'appareil, même hors ligne.
• Boussole de qibla et distance jusqu'à la Kaaba.
• Tasbih : compteur persistant, objectifs, retour haptique.
• Compteurs Bluetooth compatibles : chaque appui compte dans l'app.
• Coran, adhkar et dhikr avec leurs sources. Al-Fatiha et le juz’ ‘Amma sont gratuits. Les textes religieux restent marqués « à vérifier ».
• Calendrier hégirien et mode Ramadan (suhur, iftar).
• Interface en français, anglais, allemand, italien et arabe.
• Zikru Premium : 12 CHF par an (abonnement renouvelé sauf annulation) ou 29 CHF à vie. Le téléchargement reste gratuit. Un achat à vie déjà fait reste valable.

## Description — EN (en-GB)
Zikru is a daily spiritual companion: offline prayer times calculated on device, qibla compass, persistent tasbih counter with haptics, and compatible Bluetooth counters. Sourced dhikr, a Hijri calendar and Ramadan (suhur, iftar). Al-Fatiha and Juz’ ‘Amma are free to memorise. Religious texts stay marked “to be verified”. Zikru Premium is CHF 12 per year (renews unless cancelled) or CHF 29 for life. The download stays free. A lifetime purchase already made stays valid. French, English, German, Italian and Arabic interface.

## Classification par âge
Voir `store/app-privacy-checklist.md` §3. Recommandé : **13+**. Messaging and Chat = Yes, User-Generated Content = Yes. Le signalement, le blocage et le filtre d’insultes sont dans l’app (politique 1.0.30). Contrôles parentaux = Yes. Aucune violence, aucun contenu sexuel, pas de jeux d’argent, pas de web ouvert, pas de publicité. La messagerie entre membres empêche 4+ et 9+.

## Confidentialité de l'app (étiquettes « nutrition »)
Réponses exactes : `store/app-privacy-checklist.md` §1. Résumé :
- **Données collectées** (toutes : App Functionality, aucun tracking) : Email Address, Name, User ID, Sensitive Info, Emails or Text Messages, Other User Content — liés à l'utilisateur, uniquement si un compte (facultatif) est créé ou si Bilal est utilisé ; Coarse Location — non liée, uniquement si la météo est activée (≈ 10 km, Open-Meteo).
- **Non collectées** : position précise (reste sur l'appareil), identifiants d'appareil, diagnostics, données d'usage, achats, santé.
- **Suivi (tracking)** : Non. Pas d'identifiant publicitaire, pas de demande ATT.
- URL de la politique : https://mohamadalhabib92.github.io/zikru/privacy/
- Contact protection des données (indiqué dans la politique fr/en/ar et sur la page d’assistance) : mohamadalhabib@live.com

Données qui restent sur l'appareil (pour information) : compteurs de tasbih, objectifs et historique ; ville ou position (horaires et qibla) ; réglages ; identifiant du compteur Bluetooth associé ; conversation avec Bilal.

Autorisations :
- Localisation « pendant l'utilisation » : facultative, calcul local des horaires et de la qibla. Si la météo est activée, une position arrondie (≈ 10 km) est envoyée à Open-Meteo. Saisie manuelle d'une ville possible.
- Bluetooth : facultatif, pour lire les appuis d'un compteur de dhikr compatible.
- Notifications : facultatives, planifiées sur l'appareil.

## Notes pour l'équipe de révision (App Review)
L'app fonctionne sans compte et hors ligne (horaires, qibla, tasbih, Coran). Un compte e-mail (code à usage unique) n'est requis que pour la Communauté / Famille ; il peut être supprimé dans l'app (Réglages › Confidentialité › Supprimer mon compte). L'assistant Bilal (IA) demande un consentement explicite avant tout envoi et peut être désactivé dans Réglages › Confidentialité. La météo est facultative et demande aussi un consentement. Le Bluetooth sert uniquement à lire les appuis d'un compteur (une simulation est disponible dans l'écran Tasbih). Aucune publicité, aucun suivi.

Achats intégrés : abonnement `ch.mohamadba.zikru.premium.annual` (12 CHF par an) et non consommable `ch.mohamadba.zikru.premium.lifetime` (29 CHF à vie). Le téléchargement, la lecture et l’écoute restent gratuits. Al-Fatiha et le juz’ ‘Amma sont gratuits. La mémorisation des autres sourates fait partie de Premium. Un achat à vie sandbox ou TestFlight de ce même identifiant reste valable. Il n’y a pas encore d’acheteurs publics. Premium débloque la création d’un zikr personnel, la création d’un groupe, les appels, l’enseignement, le texte de leçon partagé et l’import par reconnaissance de texte. Rejoindre par invitation ou demande acceptée reste gratuit. Écran Premium : les deux options, prix StoreKit, Restaurer, gérer l’abonnement, texte de renouvellement, liens confidentialité et conditions. Compte sandbox : voir `docs/pricing.md`. Aucun paiement sur la version web.

Contact révision : à compléter (prénom, nom, téléphone, e-mail de Mohamed). Compte de démonstration : à fournir si la Communauté est visible (YOUR_DEMO_EMAIL — code OTP).

## Captures d'écran à fournir
- iPhone 6,9 pouces (1320 × 2868 ou 1290 × 2796) : 3 à 10 captures.
- iPad 13 pouces (2064 × 2752 ou 2048 × 2732) : 3 à 10 captures (obligatoire car l'app est disponible sur iPad).

## Risques de refus (App Review) et corrections
| Niveau | Risque | À faire avant soumission |
|---|---|---|
| Moyen | 2.1 Contenus marqués « exemples à faire valider » et écran « Configuration manquante » (Supabase). | Faire valider les dhikr par un référent, retirer la mention « exemple » et masquer l'écran de configuration dans la version App Store. |
| Moyen | 4.3 : le marché des apps de prière est très saturé. | Mettre en avant la fonction distinctive (compteurs Bluetooth, hégirien unifié) dans la description et les captures. |
| Faible | Le Bluetooth doit être réellement utile pour le test. | Le mode de simulation et les notes de révision le permettent ; fournir une vidéo de démonstration avec un vrai compteur si possible. |
