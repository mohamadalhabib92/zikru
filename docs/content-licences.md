# Sources du Coran et usage dans une app payante

Relevé du 10 décembre 2026. Ceci décrit ce que le code demande ou embarque quand `EXPO_PUBLIC_STORE_RELEASE=1` (profils EAS `production` et `production-tv`). Ce n’est pas un avis d’avocat.

Zikru Premium ne ferme pas la lecture ni l’écoute des 114 sourates. Il ferme la mémorisation des sourates 2 à 77, comme sur la branche qui ajoute l’abonnement annuel et l’achat à vie. Le contenu Quran Foundation n’est pas vendu à part.

Sans le drapeau (développement), le pulaar QuranEnc et d’anciens miroirs restent joignables. Le wolof n’a pas de traduction acceptable, ni en développement ni en App Store.

Le relais est décrit dans `docs/qf-relay.md`. Il n’est pas déployé par ce changement. Aucun `client_secret` n’est dans l’app. Aucune base Quran Foundation n’est dans le paquet : cache appareil, effaçable, rafraîchi si la dernière synchro a plus de 7 jours. Hors ligne, le cache reste affiché.

Conditions Quran Foundation, https://api-docs.quran.foundation/legal/developer-terms/, « Last updated: 2026-11-20 » :

> A Developer may charge for an Application, offer subscriptions or in-app purchases, display advertising, accept donations, or use a freemium model, provided that: Quran Foundation Content is displayed only as part of the Application’s end-user experience; Quran Foundation Content and raw API data are not sold, sublicensed, or redistributed; and the Application complies with these Terms.

L’écran Sources nomme Quran Foundation, les traducteurs et les récitateurs.

## Audio — récitateur par verset

Fichier : `src/lib/recitation.ts`. Rien n’est dans le binaire. L’URL vient de `GET /content/api/v4/recitations/{id}/by_chapter/{sourate}` (hôtes `verses.quran.foundation`, `audio.qurancdn.com`, `verses.quran.com` seulement). La copie hors ligne va dans le cache privé, hors iCloud.

| Identifiant Zikru | Identifiant QF | Récitateur | Style |
|---|---|---|---|
| `alafasy` | 7 | Mishary Rashid Alafasy | Murattal |
| `husary` | 6 | Mahmoud Khalil al-Husary | Murattal |
| `husary-muallim` | 12 | Al-Husary (Mu‘allim) | Enseignement |
| `minshawi` | 9 | Muhammad Siddiq al-Minshawi | Murattal |
| `minshawi-mujawwad` | 8 | Muhammad Siddiq al-Minshawi | Mujawwad |
| `abdulbasit` | 2 | Abdul Basit Abdus-Samad | Murattal |
| `abdulbasit-mujawwad` | 1 | Abdul Basit Abdus-Samad | Mujawwad |
| `sudais` | 3 | Abdul Rahman as-Sudais | Murattal |
| `shatri` | 4 | Abu Bakr al-Shatri | Murattal |
| `rifai` | 5 | Hani ar-Rifai | Murattal |
| `shuraym` | 10 | Saud ash-Shuraym | Murattal |
| `tablawi` | 11 | Mohamed al-Tablawi | Murattal |

Un choix enregistré `warsh-dosary` ou `warsh-jazaery` devient `alafasy` dans le build store. Les fichiers déjà téléchargés ne sont pas effacés. Un message s’affiche une fois. Les clés `qr-prefs` et `hifz-prefs` ne changent pas de nom.

Retirés du build store (module `legacy-sources.ts`, remplacé par un stub Metro) : EveryAyah, `cdn.islamic.network`, mp3quran (y compris al-Kahf, remplacé par Alafasy via Quran Foundation), QuranicAudio hors hôtes Quran Foundation.

## Texte arabe

**Tanzil Quran Text v1.1, Hafs**, embarqué, non modifié. Creative Commons Attribution 3.0, https://tanzil.net/docs/text_license et https://creativecommons.org/licenses/by/3.0/legalcode. Pas de clause « non commercial » dans cette notice. Le crédit reste sur l’écran Sources, avec le lien tanzil.net.

## Traductions

Défaut par langue. La liste affichée sur Sources s’allonge avec `GET /content/api/v4/resources/translations` quand le relais répond. Les identifiants ci-dessous ne sont pas une liste fermée.

| Langue | Défaut QF | Nom retenu | Autres |
|---|---|---|---|
| fr | 779 | Rachid Maash | |
| en | 20 | Saheeh International | 19 Pickthall |
| ur | 54 | Muhammad Junagarhi | 234, 819 |
| id | 33 | | |
| bn | 161 | | |
| tr | 77 | Diyanet | |
| fa | 135 | | |
| ha | 32 | | |
| sw | 49 | | |
| so | 46 | | |
| ps | 118 | | |
| uz | 55 | | |
| bs | 126 | | |
| ta | 50 | | |
| ml | 80 | | |
| ms | 39 | droits de tiers en attente | |
| kk | 222 | droits de tiers en attente | |
| sd | 238 | droits de tiers en attente | |
| ru | 79 | droits de tiers en attente | |
| it | 153 | droits de tiers en attente | |
| ko | 219 | droits de tiers en attente | |
| de | 27 | | |
| es | 83 | | |
| pt | 103 | | |
| sq | 88 | | |
| az | 75 | | |
| am | 87 | | |
| bm | 795 | | |
| zh | 56 | | |
| prs | 785 | | |
| dv | 86 | | |
| nl | 235 | | |
| hi | 122 | | |
| ja | 218 | | |
| ku | 81 | | |
| ne | 108 | | |
| om | 111 | | |
| sv | 48 | | |
| tg | 139 | | |
| th | 230 | | |
| ug | 76 | | |
| vi | 220 | | |
| yo | 125 | | |
| ber | 236 | Amazigh | |
| bg | 237 | | |
| ro | 782 | | |
| ckb | (liste vivante) | sorani, pas d’identifiant figé | |
| ce | 106 | | |
| km | 128 | | |
| tl | 211 | | |
| si | 228 | | |
| rw | 774 | | |
| lg | 232 | | |
| gu | 225 | | |
| mr | 226 | | |
| te | 227 | | |
| kn | 771 | | |
| as | 120 | | |
| uk | 217 | | |
| pl | 42 | | |
| he | 233 | | |

Malais, kazakh, sindhi, russe, italien et coréen restent proposés. La mention « droits de tiers en attente » est dans ce tableau et sur le choix de traduction.

Pulaar (`ff`) : QuranEnc `fulani_rwwad` seulement sans le drapeau store. Avec le drapeau, pas de sens pulaar. Wolof : aucun.

Anciens identifiants migrés s’ils étaient enregistrés : `fr.hamidullah` → `qf:779`, `en.pickthall` → `qf:19` (le défaut anglais des nouveaux lecteurs est Saheeh, `qf:20`), `qe:urdu_junagarhi` → `qf:54`, et les autres clés QuranEnc de la vague 1 vers le défaut du tableau. Le texte Hamidullah n’est plus dans `src/lib/quran-duas.ts`. Le dossier `src/lib/quran-tr/pickthall` est retiré. La translittération Tanzil (`en.transliteration`) et Jalalayn ne sont pas demandés dans le build store.

Les du‘as coraniques gardent l’arabe. Le sens est demandé au relais (Maash ou Saheeh selon la langue) et mis en cache.

## Tafsir

Build store : as-Sa‘di, Quran Foundation 91. Muyassar, Jalalayn et Ibn Kathir abrégé ne sont pas demandés. Un tafsir est une explication humaine, pas le texte révélé.

## Hors du build store

`metro.config.js` remplace `legacy-sources`, `quran-enc` et `quran-dua-enc` par des stubs quand `EXPO_PUBLIC_STORE_RELEASE=1`. Le test `scripts/test-qf-content.mjs` refuse une URL de ces hôtes dans `src/` en dehors de ces modules.
