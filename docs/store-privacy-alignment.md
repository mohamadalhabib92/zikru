# Alignement confidentialité — App Store, Google Play, manifeste Apple

Référence pour recopier les réponses dans App Store Connect et Google Play Console.
Rien n’a été soumis. Source de vérité du texte utilisateur : `src/lib/privacy-policy.ts`
(écran `/privacy` et page https://mohamadalhabib92.github.io/zikru/privacy/).

Éditeur : **Mohamed El Habib Ba, Suisse**. Contact public unique : **contact@zikru.app**.

Le manifeste iOS n’est pas un fichier `PrivacyInfo.xcprivacy` versionné : le projet utilise
la génération native continue. Expo écrit `PrivacyInfo.xcprivacy` à partir de
`app.json` → `expo.ios.privacyManifests`. Aucun écart réel n’a été trouvé entre le code
des builds store et ce manifeste : les types collectés restent ceux déjà déclarés.
`PrivacyInfo.xcprivacy` n’a donc pas été modifié à la main.

## 1. Domaines et endpoints réellement contactés

Les liens ouverts seulement quand la personne touche une source (dorar.net, sunnah.com,
pages de licence, EULA Apple) ne sont pas des collectes automatiques.

| Domaine / endpoint | Fichier:ligne | Finalité | Optionnel / consentement |
|---|---|---|---|
| `wzcrghubbxelyxcspldk.supabase.co` (ou `EXPO_PUBLIC_SUPABASE_URL`) | `src/lib/backend.ts:10`, `src/lib/supabase.native.ts:9`, `src/lib/supabase-client.ts:11` | Compte, communauté, sync, RPC | Oui — compte facultatif |
| `…supabase.co/functions/v1/bilal` | `src/lib/bilal.ts:20` | Messages Bilal vers la fonction Edge | Oui — consentement IA |
| `api.anthropic.com` | `supabase/functions/bilal/index.ts:63` | Fournisseur IA par défaut (`AI_PROVIDER` absent ou `anthropic`) | Oui — via Bilal, côté serveur |
| `api.openai.com` | `supabase/functions/bilal/index.ts:54` | Fournisseur IA seulement si `AI_PROVIDER=openai` | Oui — via Bilal, côté serveur |
| `…supabase.co/functions/v1/call-token` | `src/lib/calls/api.ts:36` | Jeton d’appel LiveKit | Oui — appel de groupe |
| URL LiveKit renvoyée par `call-token` (`LIVEKIT_URL`) | `src/components/call/call-screen.tsx:234`, `supabase/functions/call-token/livekit.ts:14` | Audio / vidéo d’appel | Oui — la personne lance l’appel |
| `api.open-meteo.com` | `src/lib/weather.ts:37` et `:45` | Météo, position arrondie ~10 km | Oui — consentement météo |
| `api.alquran.cloud` | `src/lib/quran.ts:52`, `src/lib/quran-offline.ts:93`, `src/lib/quran-reader-data.ts:88` et `:138`, `src/app/search.tsx:136`, `src/lib/kahf.ts:5` | Traductions, tafsir, recherche, texte al-Kahf | À l’ouverture de la fonction |
| `api.alquran.cloud` (`quran-tajweed`) | `src/components/bien-etre/tajwid-data.ts:17` | Annotations tajwid | Seulement si licence confirmée ou aperçu local ; jamais en production store |
| `api.quran.com` | `src/lib/quran-reader-data.ts:142` | Tafsir as-Sa‘di (Ibn Kathir masqué en store) | À l’ouverture du tafsir |
| `quranenc.com` | `src/lib/quran-enc.ts:9` et `:34` | Traductions QuranEnc | Bloqué si `EXPO_PUBLIC_STORE_RELEASE=1` |
| `everyayah.com` | `src/lib/recitation.ts:51`, `src/lib/audio-store.ts:28`, `src/lib/audio-dl.ts:198` | Récitation verset par verset | Après ouverture / téléchargement |
| `cdn.islamic.network` | `src/lib/recitation.ts:53`, `src/lib/kahf.ts:4` | Secours audio | Si la source principale échoue |
| `cdn.mp3quran.net` | `src/lib/kahf.ts:4` | Audio de la sourate al-Kahf | À la lecture du vendredi |
| `upload.wikimedia.org` | `src/lib/adhan-voices.ts:151-157` | Voix d’adhan non embarquées | Si la personne choisit cette voix |
| `EXPO_PUBLIC_ADHAN_AUDIO_URL` | `src/lib/audio.ts:34` | Voix d’adhan supplémentaire | Seulement si l’URL est renseignée au build |
| URL audio collée par l’utilisateur | `src/app/songs.tsx:42` et `:73` | Musique spirituelle personnelle | Oui — action de la personne |
| `mohamadalhabib92.github.io` | `src/lib/backend.ts:18`, pages `public/` | Site, PWA, politique, assistance, conditions | Hébergement GitHub Pages |
| `exp.host` | `src/lib/group-push.native.ts:42`, `supabase/functions/push-group-message/index.ts:78`, `supabase/functions/call-token/index.ts:139` | Jeton et envoi push de groupe | Inactif : `EXPO_PUBLIC_GROUP_PUSH` n’est pas `1` dans `eas.json` production |
| Apple StoreKit / Google Play Billing | `src/lib/premium-store.native.ts` | Achat Premium | Oui — la personne achète ; le reçu reste sur l’appareil |
| Stripe | `src/lib/web-checkout.ts` | Aucun appel réseau : le module n’est pas branché | Non contacté |

Hors ligne : horaires, qibla, hégirien, texte arabe Tanzil, Pickthall, Bluetooth du compteur.

## 2. App Store Connect → App Privacy

**« Do you or your third-party partners collect data from this app? » → Yes**

Pour chaque type : Purpose = **App Functionality**. Tracking = **No**. Pas d’ATT.

| Catégorie Apple | Type | Collecté ? | Linked to the user? | Tracking |
|---|---|---|---|---|
| Contact Info | Email Address | Oui | Yes | No |
| Contact Info | Name | Oui | Yes | No |
| Contact Info | Phone, Physical Address, Other | Non | — | — |
| Location | Coarse Location | Oui | No | No |
| Location | Precise Location | Non | — | — |
| Sensitive Info | Sensitive Info | Oui | Yes | No |
| User Content | Emails or Text Messages | Oui | Yes | No |
| User Content | Audio Data | Oui | Yes | No |
| User Content | Photos or Videos | Oui | Yes | No |
| User Content | Other User Content | Oui | Yes | No |
| Identifiers | User ID | Oui | Yes | No |
| Identifiers | Device ID | Non (push de groupe désactivé en store) | — | — |
| Purchases | Purchase History | Non | — | — |
| Search History | Search History | Non — la requête part vers alquran.cloud comme une page web, sans compte ; Zikru ne conserve pas l’historique sur ses serveurs | — | — |
| Health, Financial, Contacts, Browsing, Usage, Diagnostics, Other | — | Non | — | — |

- Privacy Policy URL : `https://mohamadalhabib92.github.io/zikru/privacy/`
- Support URL : `https://mohamadalhabib92.github.io/zikru/support/`
- Contact : `contact@zikru.app`
- Éditeur / copyright : Mohamed El Habib Ba, Suisse

Si `EXPO_PUBLIC_GROUP_PUSH=1` est activé plus tard, déclarer **Device ID** (jeton Expo), lié au compte, App Functionality, Tracking No, et mettre à jour la politique avant le build.

## 3. Google Play Console → Sécurité des données

- Collecte ou partage des types requis ? → **Yes**
- Données chiffrées en transit ? → **Yes**
- Suppression des données ? → **Yes** — dans l’app ; URL `https://mohamadalhabib92.github.io/zikru/privacy/#fr-retention`
- Création de compte : e-mail + code, compte **facultatif**
- Contact / développeur : Mohamed El Habib Ba, Suisse — `contact@zikru.app`

| Catégorie Play | Type | Collecté | Éphémère | Facultatif |
|---|---|---|---|---|
| Location | Approximate location | Oui | Oui | Oui (météo) |
| Location | Precise location | Non | — | — |
| Personal info | Name | Oui | Non | Oui (compte) |
| Personal info | Email address | Oui | Non | Oui (compte) |
| Personal info | User IDs | Oui | Non | Oui (compte) |
| Personal info | Religious beliefs | Oui | Non | Oui (compte) |
| Messages | Other in-app messages | Oui | Non | Oui |
| Audio | Voice or sound recordings | Oui | Oui | Oui (appel) |
| Photos and videos | Videos | Oui | Oui | Oui (appel vidéo) |
| App activity | Other user-generated content | Oui | Non | Oui |
| Financial info | Purchase history | Non | — | — |
| Device or other IDs | Device ID | Non en store | — | — |
| App info and performance | — | Non | — | — |

Shared = **No** au sens Google pour Supabase, Anthropic, Open-Meteo et le LiveKit auto-hébergé
(sous-traitants). Si Play exige Shared pour Bilal ou LiveKit : Shared → App functionality.

## 4. Écarts vérifiés

| Sujet | Code | Politique | Manifeste Apple | Stores |
|---|---|---|---|---|
| Identité / contact | `contact@zikru.app`, nom + pays | Aligné FR/EN/AR | — | À recopier |
| Météo coarse | `src/lib/weather.ts` | §3 | Coarse Location, non lié | Coarse / Approximate |
| Compte | Supabase Zurich | §4 | Email, Name, User ID, Sensitive, messages, other content | Aligné |
| Bilal | Edge + Anthropic (OpenAI si configuré) | §5 | Messages | Aligné |
| Appels | LiveKit | §4 | Audio, Photos/Videos | Aligné |
| Push groupe | drapeau off en production | §2 | Device ID non déclaré | Non déclaré |
| Achat | reçu local | §13 | Purchase History absent | Non collecté |
| quranenc | bloqué en store | §6 nommé, non contacté en store | — | — |

Verdict technique dépôt : politique, manifeste `app.json` et ce tableau sont alignés sur le code.
Les fiches App Store Connect et Google Play Console elles-mêmes n’ont pas été ouvertes ni modifiées.
