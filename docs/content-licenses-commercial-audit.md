# Audit des licences commerciales — Lot 7 (P0-7)

Date de vérification : **2026-12-28**.  
Périmètre : app Zikru avec offre Premium (achat unique).  
Règle : chaque ligne distingue un fait lu sur la page citée (`[DONNÉE]`) et une condition non vérifiable depuis cette VM (`NON TROUVÉ`). Aucune URL n’est inventée.

Les traductions autres que Pickthall restent dans le dépôt. En `EXPO_PUBLIC_STORE_RELEASE=1`, seules le texte arabe Tanzil et Pickthall sont exposées.

## Tableau

| Source | Condition exacte | Lien | Verdict |
| --- | --- | --- | --- |
| Tanzil Quran Text | `[DONNÉE]` Page lue le 2026-12-28 : « License: Creative Commons Attribution 3.0 ». « Permission is granted to copy and distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED. » « This Quran text can be used in any website or application, provided that its source (Tanzil Project) is clearly indicated, and a link is made to tanzil.net ». « This copyright notice shall be included in all verbatim copies ». La page ne formule pas d’interdiction d’usage commercial. | https://tanzil.net/docs/text_license | Utilisable dans une app Premium **si** le texte reste verbatim, la notice est conservée, la source est citée et un lien vers tanzil.net est présent. Statut interne : licence confirmée pour le texte arabe. |
| Al Quran Cloud — API et texte | `[DONNÉE]` Conditions « Last updated 13 November 2026 », lues le 2026-12-28 : « The website, the API and the audio CDN are completely free. » « You may use, store and show the text freely. » « Keep it exactly as it is ». « If you republish it, please credit its source. » | https://alquran.cloud/terms-and-conditions | Texte : usage libre sous conservation exacte et crédit. L’app embarque déjà Tanzil ; alquran.cloud reste un canal de lecture / cache. |
| Al Quran Cloud — traductions | `[DONNÉE]` Même page : « Translations and recitations remain the copyright of their translators and reciters. » « If you republish a translation, credit the translator by name. » « we do not give express permission or written authorisation for any specific use cases. » | https://alquran.cloud/terms-and-conditions | Hamidullah et les autres sens servis par cette API : **accord écrit requis**. Masqués en store. Pickthall n’est pas autorisé par cette phrase d’Al Quran Cloud ; son statut vient du domaine public (voir ligne Pickthall). |
| Al Quran Cloud — récitations | `[DONNÉE]` Même page : « You may stream, embed and download the recitations for personal and educational use. » « If you put them in a commercial product, the reciters may ask you to remove them. » | https://alquran.cloud/terms-and-conditions | Pour une app Premium : **non confirmé**. Les récitateurs peuvent demander le retrait. Masqués en store. |
| Quran.com — conditions du service | `[DONNÉE]` Page lue le 2026-12-28, §1.4 : le Content est « FOR YOUR PERSONAL, NON-COMMERCIAL USE ONLY ». §2.3 : « you will not use the Service for any revenue generating endeavor, commercial enterprise » et pas de copie / affichage public « without the prior written consent of Quran.com ». | https://quran.com/terms-and-conditions | Usage direct du service Quran.com dans une app Premium : **accord écrit requis**. Distinct des Developer Terms ci-dessous. |
| Quran Foundation — Developer Terms | `[DONNÉE]` Page « Last updated: 2026-12-28 », lue le 2026-12-28 : « A Developer may charge for an Application, offer subscriptions or in-app purchases […] provided that: Quran Foundation Content is displayed only as part of the Application’s end-user experience; Quran Foundation Content and raw API data are not sold, sublicensed, or redistributed ». Cache en principe limité à 1 semaine, sauf Content Sync ou téléchargement audio hors ligne selon §3.1. Les enregistrements depuis les hôtes Quran Foundation « are Quran Foundation Content under these Terms whether or not they are obtained through the APIs. » | https://api-docs.quran.foundation/legal/developer-terms/ | Une app payante **peut** afficher le contenu **si** elle respecte ces Developer Terms (compte Developer Console, pas de redistribution, limites de cache). `[DONNÉE]` Le code actuel appelle `https://api.quran.com/api/v4/tafsirs/...` et met le tafsir en cache sans limite d’une semaine visible dans `getTafsir`. Conformité **non établie**. Tafsirs masqués en store. |
| EveryAyah — page d’accueil | `[DONNÉE]` Page lue le 2026-12-28 : navigation (Home, Quran Text, Recitations, Contact). **Aucune condition de licence** des MP3 n’y figure. | https://everyayah.com | **NON TROUVÉ** : pas de licence site pour les récitations. Vérifier en ouvrant https://everyayah.com et en demandant une licence écrite à EveryAyah / VerseByVerseQuran. |
| EveryAyah — timings | `[DONNÉE]` Fichier lu le 2026-12-28 : « (C) VerseByVerseQuran.com. You must link back to our site from your product and web-site to use these timings. Full License at http://versebyversequran.com/site/license ». | https://www.everyayah.com/data/timings_files/000_disclaimer.txt | Cette clause vise les **fichiers de timings**, pas une licence commerciale des MP3. L’URL de licence citée n’a pas été ouverte avec succès comme page de conditions dans cet audit : **NON TROUVÉ** pour le texte intégral de `versebyversequran.com/site/license`. Vérifier en ouvrant cette URL. |
| Mishary Rashid Alafasy | Récitateur du dépôt (`Alafasy_128kbps`, aussi Kahf via mp3quran.net / islamic.network). Aucune page de licence du récitateur n’a été trouvée depuis la VM. | https://everyayah.com | **NON TROUVÉ**. Demander une autorisation écrite au récitant ou à l’éditeur de l’enregistrement, pour une app Premium. |
| Mahmoud Khalil al-Husary | `Husary_128kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Al-Husary (Muʿallim) | `Husary_Muallim_128kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Muhammad Siddiq al-Minshawi | `Minshawy_Murattal_128kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Abdul Basit Abdus-Samad | `Abdul_Basit_Murattal_192kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Ibrahim al-Dosary (Warsh) | `warsh/warsh_ibrahim_aldosary_128kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Yassin al-Jaza’iri (Warsh) | `warsh/warsh_yassin_al_jazaery_64kbps` | https://everyayah.com | **NON TROUVÉ**. Même vérification. |
| Pickthall 1930 (traduction déjà dans l’app) | `[DONNÉE]` Fiche Project Gutenberg eBook 16955, lue le 2026-12-28 : traducteur « Pickthall, Marmaduke William, 1875-1936 » ; champ Copyright : « Public domain in the USA. » | https://www.gutenberg.org/ebooks/16955 | Domaine public **aux États-Unis** selon Gutenberg. Les autres juridictions n’ont pas été vérifiées une par une ici. Conservé en store comme seule traduction, conformément au lot. Relecture savante toujours demandée dans le CSV. |
| QuranEnc (hors périmètre store du lot, cité pour l’audit) | `[DONNÉE]` Page lue le 2026-12-28, « Terms of re-publishing » : republication possible si pas de modification, crédit QuranEnc.com, numéro de version, notification des remarques, mise à jour, pas de publicité inappropriée. La page ne dit pas « accord écrit pour une app commerciale ». | https://quranenc.com/en/home/about/terms-of-use | Conditions publiques lues. Le lot exige un **accord écrit** avant d’afficher une traduction en store. QuranEnc reste masqué en store. |

## Options de domaine public à faire valider (non ajoutées)

Aucune traduction nouvelle n’a été intégrée.

1. **Pickthall, 1930** — déjà dans l’app. Gutenberg : domaine public aux USA (fiche ci-dessus). À faire confirmer par Mohamed / un savant pour le fond, et pour les juridictions de distribution.
2. **Kazimirski, éditions du XIXe siècle** — notices Gallica BnF trouvées le 2026-12-28 (ex. édition 1852 : https://gallica.bnf.fr/ark:/12148/bpt6k6529874t ; édition 1840 : https://gallica.bnf.fr/ark:/12148/bpt6k6208760v). La page Gallica n’a pas pu être lue entièrement depuis la VM (délai dépassé) : le champ de droits exact sur Gallica est **NON TROUVÉ** ici. Vérifier sur la notice Gallica le statut de réutilisation, puis faire valider le texte par un savant avant tout ajout. Ne pas télécharger ni coller cette traduction dans l’app sans cette validation.

Yusuf Ali et Shakir apparaissent sur la même fiche Gutenberg 16955 ; leur statut n’est **pas** traité comme acquis pour Zikru dans ce lot.

## Comment vérifier un NON TROUVÉ

1. Ouvrir l’URL citée et copier la clause de licence.
2. Si la page n’existe pas, écrire au contact publié par la source et conserver la réponse.
3. Ne marquer `license: confirmée` dans le registre qu’après cette pièce.
