# Sources du Coran et usage dans une app payante

Relevé du 10 décembre 2026, lecture seule du dépôt et des pages citées. Ceci décrit ce que le code demande ou embarque. Ce n’est pas un avis d’avocat.

Zikru Premium (abonnement ou achat à vie) ne ferme pas la lecture ni l’écoute. Il ferme la mémorisation des sourates 2 à 77. Les phrases ci-dessous portent sur le fait de mettre ces sources dans une application qui a un achat intégré, même si le Coran lui-même reste gratuit.

Le profil EAS `production` pose `EXPO_PUBLIC_STORE_RELEASE=1` (`eas.json`). Ce drapeau coupe les sources dont la licence n’est pas confirmée (`src/lib/release-content.ts`). Sans ce drapeau (développement), le même code les redemande.

## Audio — récitateur par verset

Fichier : `src/lib/recitation.ts`. Rien n’est dans le binaire. Lecture : `https://everyayah.com/data/{dossier}/{sourate 3 chiffres}{verset 3 chiffres}.mp3`. Secours, seulement si une édition est indiquée : `https://cdn.islamic.network/quran/audio/{édition}/{n° global}.mp3`.

| Identifiant | Récitateur | Dossier EveryAyah | Secours Islamic Network |
|---|---|---|---|
| `alafasy` | Mishary Rashid Alafasy | `Alafasy_128kbps` | `128/ar.alafasy` |
| `husary` | Mahmoud Khalil al-Husary | `Husary_128kbps` | `128/ar.husary` |
| `husary-muallim` | Al-Husary (Mu‘allim) | `Husary_Muallim_128kbps` | aucun |
| `minshawi` | Muhammad Siddiq al-Minshawi | `Minshawy_Murattal_128kbps` | `128/ar.minshawi` |
| `abdulbasit` | Abdul Basit Abdus-Samad | `Abdul_Basit_Murattal_192kbps` | `192/ar.abdulbasitmurattal` |
| `warsh-dosary` | Ibrahim al-Dosary (Warsh) | `warsh/warsh_ibrahim_aldosary_128kbps` | aucun |
| `warsh-jazaery` | Yassin al-Jaza’iri (Warsh) | `warsh/warsh_yassin_al_jazaery_64kbps` | aucun |

Tous ont `licenseStatus: 'doubt'` et la phrase « Droits du récitateur — licence ouverte non vérifiée ».

**EveryAyah.com** — https://everyayah.com, relu le 10 décembre 2026. La page d’accueil ne publie pas de licence. **NON TROUVÉ.**

**Al Quran Cloud / cdn.islamic.network** — https://alquran.cloud/terms-and-conditions, « Last updated 13 November 2026 » :

> You may stream, embed and download the recitations for personal and educational use. If you put them in a commercial product, the reciters may ask you to remove them.

> Translations and recitations remain the copyright of their translators and reciters.

L’écran Crédits cite encore les conditions du 14 juin 2026. La page du CDN (https://alquran.cloud/cdn) explique les adresses, sans autre clause commerciale.

Le texte affiché avec les deux récitateurs Warsh reste Hafs (Tanzil). Aucun texte Warsh n’est embarqué.

## Audio — sourate al-Kahf en un fichier

`src/lib/kahf.ts`, Mishary Alafasy, sourate 18 entière :

1. `https://cdn.mp3quran.net/audio/mishary-alafasy/r1/018.mp3`
2. secours `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/18.mp3`

**mp3quran.net** — https://mp3quran.net/eng, relu le 10 décembre 2026. Aucune licence sur cette page. **NON TROUVÉ.**

Le secours relève des conditions Al Quran Cloud citées plus haut.

## Texte arabe

**Tanzil Quran Text v1.1, Hafs**, embarqué, non modifié :

- Uthmani : `src/lib/quran-uthmani.ts`
- Simple (recherche) : `src/lib/quran-text.ts`
- Pages, juz’, hizb, sajdas : `src/lib/quran-meta.ts` (« Tanzil Quran Metadata » v1.0, Copyright (C) 2008-2026 Tanzil.net)

https://tanzil.net/docs/text_license :

> Permission is granted to copy and distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED.

> This Quran text can be used in any website or application, provided that its source (Tanzil Project) is clearly indicated, and a link is made to tanzil.net to enable users to keep track of changes.

Licence nommée : Creative Commons Attribution 3.0, https://creativecommons.org/licenses/by/3.0/legalcode :

> Licensor hereby grants You a worldwide, royalty-free, non-exclusive, perpetual (for the duration of the applicable copyright) license to exercise the rights in the Work

Pas de clause « non commercial » dans cette notice. Un achat intégré à côté de ce texte n’est pas interdit par ces phrases. Modifier le texte l’est.

**Texte arabe demandé en ligne à Al Quran Cloud** (en plus du Tanzil déjà dans l’app) :

- `quran-simple-enhanced` et `quran-uthmani` : `src/lib/quran.ts`, `src/lib/kahf.ts` (`KAHF_TEXT_URL`)
- recherche : `src/app/search.tsx`

https://alquran.cloud/terms-and-conditions, section « The Qurʾān text » :

> You may use, store and show the text freely.

> If you republish it, please credit its source.

Pas de clause « non commercial » sur ce paragraphe de texte arabe.

**Du‘as embarquées** — `src/lib/quran-duas.ts`, généré depuis api.alquran.cloud. L’arabe vient de `quran-simple-enhanced`. La translittération, Hamidullah et Pickthall sont aussi dans ce fichier (voir plus bas).

**Couleurs de tajwīd** (`quran-tajweed`, GlobalQuran via alquran.cloud) : le code existe (`src/components/bien-etre/tajwid-data.ts`) mais `tajwidColorsAllowed` reste faux tant que `YOUR_TAJWID_DATA_LICENSE` n’est pas remplacé. Le build App Store ne les affiche pas. Licence des marques de couleur : **NON TROUVÉ.** Les conditions Al Quran Cloud, notées dans `docs/v3-groups-teaching-quran.md`, ne donnent pas de licence propre à ces marques.

## Traductions servies dans le build App Store

`editionFor` (`src/lib/quran-licenses.ts`) avec le drapeau store :

- anglais : Pickthall (`en.pickthall`)
- toute autre langue d’interface, y compris l’allemand et l’arabe : Hamidullah (`fr.hamidullah`)

**Marmaduke Pickthall, *The Meaning of the Glorious Koran*, 1930.** Copie dans `src/lib/quran-tr/pickthall/` (« Texte recopié tel quel depuis l’édition en.pickthall d’api.alquran.cloud ») et dans les du‘as. Le dépôt écrit : « Domaine public (publié en 1930 ; auteur décédé en 1936) ». L’URL citée est le catalogue `https://api.alquran.cloud/v1/edition/translation`, pas un texte de licence. Fichier de licence : **NON TROUVÉ.**

**Muhammad Hamidullah, *Le Saint Coran*.** Demandé à `api.alquran.cloud` (`fr.hamidullah`) et recopié dans `src/lib/quran-duas.ts`. Le champ du dépôt est encore `YOUR_QURAN_TRANSLATIONS_LICENSES`, statut `todo`. **NON TROUVÉ.** La page Al Quran Cloud dit seulement :

> If you republish a translation, credit the translator by name.

Elle ne dit pas si un achat intégré est permis pour cette traduction-là. Les droits restent au traducteur (même page).

## Traductions présentes dans le dépôt, coupées du build App Store

Sans `EXPO_PUBLIC_STORE_RELEASE=1`, `editionFor` prend QuranEnc (`src/lib/quran-enc.ts`, `https://quranenc.com/api/v1`). Avec le drapeau, `editionFetchAllowed` refuse tout identifiant `qe:` : le réseau n’est pas appelé. https://quranenc.com/en/home, relu le 10 décembre 2026, ne montre pas de licence. https://quranenc.com/en/about répond 404. **NON TROUVÉ** pour l’usage dans une app payante.

| Langue | Clé QuranEnc | Traducteur / ouvrage | Version notée dans le code |
|---|---|---|---|
| de, de-CH | `german_bubenheim` | Bubenheim & Elyas, *Der edle Qur’an* | 1.1.5 |
| ff | `fulani_rwwad` | Rowwad (Fulani) | 1.0.2 |
| tr | `turkish_shahin` | Ali Özek et al. | 1.0.0 |
| ur | `urdu_junagarhi` | Muhammad Junagarhi | 1.1.3 |
| id | `indonesian_affairs` | Kemenag | 1.0.1 |
| fa | `persian_ih` | Rowwad (persan) | 1.1.3 |
| ha | `hausa_gummi` | Abu Bakr Mahmoud Jumi | 1.2.2 |
| sw | `swahili_barawani` | Ali Muhsin Al-Barwani | 1.0.1 |
| es | `spanish_garcia` | Muhammad Isa García | 1.0.2 |
| it | `italian_rwwad` | Rowwad (italien) | 1.0.2 |
| pt | `portuguese_nasr` | Helmi Nasr | 1.4.1 |

`de.bubenheim` est aussi nommé dans `TRANSLATION_SOURCES`, toujours `YOUR_QURAN_TRANSLATIONS_LICENSES`. Le lecteur store n’appelle pas cette édition : l’allemand retombe sur Hamidullah. **NON TROUVÉ.**

**Translittération `en.transliteration`** (alquran.cloud / Tanzil). Coupée du réseau dans le build store (`editionFetchAllowed`). Elle reste dans `src/lib/quran-duas.ts`, généré avant cette coupe. `src/lib/release-content.ts` l’étiquette « Translittération Tanzil (licence non commerciale) », sans URL. https://tanzil.net/docs/translit n’existe pas (« This topic does not exist yet »). La page https://tanzil.net/download/ ne répète que les conditions du texte coranique, pas une clause à part pour la translittération. Texte de licence de la translittération : **NON TROUVÉ.**

**At-Tafsir al-Muyassar** comme édition de sens arabe (`ar.muyassar`) : seulement si `kfgqpc-text-font` est autorisé, ce qui est faux dans le build store. Licence propre : **NON TROUVÉ** (`YOUR_QURAN_TRANSLATIONS_LICENSES`).

## Tafsirs (explication, pas le texte révélé)

`src/lib/quran-reader-data.ts`. Dans le build store, `tafsirAllowed` retire Muyassar et Ibn Kathir. Jalalayn et as-Sa‘di restent demandés.

| Identifiant | Ouvrage | Adresse | Build store |
|---|---|---|---|
| `jalalayn` | Tafsir al-Jalalayn | `api.alquran.cloud` `ar.jalalayn` | demandé |
| `saadi` | Tafsir as-Sa‘di | `api.quran.com` tafsir 91 | demandé |
| `muyassar` | At-Tafsir al-Muyassar | `api.alquran.cloud` `ar.muyassar` | non |
| `ibnkathir` | Ibn Kathir abrégé, anglais | `api.quran.com` tafsir 169 | non |

Jalalayn : mêmes conditions Al Quran Cloud que les traductions (crédit, droits au traducteur). Clause propre à un achat intégré : **NON TROUVÉ** au-delà de cette page.

As-Sa‘di et Ibn Kathir : Quran Foundation, https://api-docs.quran.foundation/legal/developer-terms/, « Last updated: 2026-11-20 » :

> A Developer may charge for an Application, offer subscriptions or in-app purchases, display advertising, accept donations, or use a freemium model, provided that: Quran Foundation Content is displayed only as part of the Application’s end-user experience; Quran Foundation Content and raw API data are not sold, sublicensed, or redistributed; and the Application complies with these Terms.

> Selling, sublicensing, or redistributing Quran Foundation Content or raw API data […] is not permitted.

Un Premium qui ne vend pas le tafsir à part est dans la phrase « in-app purchases » autorisée. Revendre le fichier ou l’API ne l’est pas.

Muyassar (Complexe du Roi Fahd) : **NON TROUVÉ.** `docs/v3-groups-teaching-quran.md` note que des polices du Complexe qui circulent autorisent un usage gratuit et interdisent en même temps la vente. Ce n’est pas une licence lue sur une page du Complexe pour ce tafsir.
