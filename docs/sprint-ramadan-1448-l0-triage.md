# L0 — Triage Ramadan 1448

Référence : `cursor/listen-verse-advance-89bf` (`c34b8ab`), 19 commits devant `release/next` (`59d1020`), 0 derrière. Cette tête est la pile #22–#26 (`release/next` ← #22 ← #23 ← #24 ← #25 ← #26). Aucun de ces six lots n’a été cherry-pické.

« Devant la pile » = commits de la branche absents de `c34b8ab` (`git rev-list --count HEAD..<branche>`).

## PR #19 — TestFlight : wirds, Verre, montre et Apple TV

- Branche : `cursor/testflight-wirds-watch-tv-4993` (`523f391`), base `main`, ouverte.
- Devant la pile : **1** commit (`523f391`, « Ouvre le salon Apple TV sans demande de connexion »). 29 commits derrière.
- Contenu unique : ne plus appeler `restore()` / `AppStore.sync` au lancement tvOS (la feuille Apple « demande de connexion »). Le build tvOS local passe à 8. Fichiers : `premium.tsx`, salon TV, `app.config.js`, tests TV.
- Déjà dans #22–#26 ? **Non.** `068ef4d` (dans `release/next`, donc sous la pile) a **remis** une restauration StoreKit au démarrage TV, avec un commentaire qui l’assume. `278912b` (#26) traite un autre symptôme (le salon qui disparaît après Sign in with Apple).
- Cherry-pick : **non.** Reprendre `523f391` annulerait le choix plus récent de la pile. À trancher à part si la feuille Apple réapparaît sur une vraie TV.

## PR #2 — UX passe plaisir

- Branche : `ux/passe-plaisir-2026-11-04` (`6c72012`), base `main`, ouverte.
- Devant la pile : **4** commits. 145 derrière.
- Contenu : `af51799` ressorts / haptique / célébrations (`src/ui/motion.tsx`, absent de la pile) ; `effec8e` Dynamic Type, cibles 44 pt, contraste (`src/ui/access.ts`, absent) ; `c4697da` Mode Focus ≥ 10 min (module entier, absent) ; `6c72012` politique LiveKit.
- Déjà dans #22–#26 ? Le correctif vie privée est **dépassé** par `a90bb9f` (#20, dans `release/next`) : `POLICY_UPDATED` est au 2026-11-10, plus au 2026-10-29. Le plaisir, l’accessibilité de cette passe et le Mode Focus **ne sont pas** dans la pile (un `useReduceMotion` plus tardif existe, pas ce module).
- Cherry-pick : **non** dans ce sprint. Le Focus et `motion.tsx` touchent la navigation et les haptiques ; les rejouer sur la tête actuelle est un conflit large, pas un correctif isolé.

## PR #6 — Apple Watch et Apple TV (première livraison)

- Branche : `cursor/apple-watch-tv-568f` (`aa1d227`), base `main`, ouverte.
- Devant la pile : **3** commits. 140 derrière.
- Contenu : `acb51e2` ajoute une app TV séparée `apps/zikru-tv` et un premier pont montre ; `ae0139b` est le même correctif vie privée ; `aa1d227` étend `staleAfter` de `src/lib/watch-snapshot.ts` pour un Isha après minuit (Lausanne en juin).
- Déjà dans #22–#26 ? La TV et la montre de la pile sont une autre architecture (`src/app/tv`, `src/lib/watch-sync.ts`). `apps/zikru-tv` et `watch-snapshot.ts` n’existent plus. Le correctif Isha n’a pas d’équivalent : la synchro actuelle porte le compteur, pas la fenêtre de prières. Vie privée : dépassée, comme en #2.
- Cherry-pick : **non.** `aa1d227` ne s’applique pas sur un fichier supprimé. À réécrire seulement si la montre réaffiche les horaires.

## PR #5 — Android Play, piste interne

- Branche : `cursor/android-play-internal-0fff` (`226d9d6`), base `main`, ouverte.
- Devant la pile : **2** commits. 140 derrière.
- Contenu : `eb94e11` (`docs/google-play.md`, `eas submit` Android `internal` / brouillon, permission `SCHEDULE_EXACT_ALARM`, demande d’alarme exacte) ; `226d9d6` vie privée.
- Déjà dans #22–#26 ? Le bundle Android de production est déjà dans `eas.json`. La soumission Play (`track: internal`, `releaseStatus: draft`) et `SCHEDULE_EXACT_ALARM` **n’y sont pas**. `docs/platforms-plan.md` dit explicitement de ne pas déclarer l’alarme exacte tant qu’elle n’est pas mesurée sur un téléphone (formulaire Google). Vie privée : dépassée.
- Cherry-pick : **non.** L’alarme exacte contredit la décision écrite du dépôt. La fiche Play pourra être reprise quand le compte Play Console existera, sans cette permission.

## PR #1 — Passe 1, fondations

- Branche : `cursor/passe-1-fondations-d33d` (`f4c2722`), base `main`, ouverte.
- Devant la pile : **1** commit. 145 derrière.
- Contenu : un commit large (51 fichiers) — ajustements de prière, horaires de mosquée, mode dispense, filets d’erreur, rôles serveur, contraste AA.
- Déjà dans #22–#26 ? Le **sujet** est dans `release/next` par un autre historique : `src/lib/prayer.ts` (mosquée, ajustements), `src/lib/dispense.ts`, `src/lib/streak.ts`, `src/lib/notify-plan.ts`. Le commit lui-même n’est pas un ancêtre. `RouteErrorBoundary.tsx` et `src/lib/crash.ts` de ce commit ne sont pas dans l’arbre actuel.
- Cherry-pick : **non.** Le patch part d’octobre 2026 et entrerait en conflit avec le code déjà réécrit. Rien d’isolé et sûr à rejouer par-dessus #22–#26.

## PR #14 — Politique in-app 1.0.29

- Branche : `fix/maintenance-2026-11-13` (`d57c516`), base `main`, ouverte.
- Devant la pile : **1** commit. 138 derrière.
- Contenu : aligne `src/lib/privacy-policy.ts` sur la page publique 1.0.29 (LiveKit, Francfort) sans changer `POLICY_UPDATED` (2026-10-29).
- Déjà dans #22–#26 ? **Oui, dépassé.** `a90bb9f` (#20) est dans `release/next`. La politique courante est datée du 10 novembre 2026 (1.0.30) et ne nomme plus Francfort (`assert.doesNotMatch(policy, /Frankfurt/)` dans `scripts/test-release-guard.mjs`).
- Cherry-pick : **non.** Rejouer ce fichier écraserait la politique 1.0.30.

## Rien à rejouer pour ce sprint

Les six branches restent ouvertes sur `main`. Leurs commits uniques sont soit déjà absorbés par un travail plus récent de `release/next`, soit des fonctionnalités larges (Focus, motion, alarme exacte Android, feuille StoreKit TV) qu’il ne faut pas poser sur la pile #22–#26 sans un essai dédié.
