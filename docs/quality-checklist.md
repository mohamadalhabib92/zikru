# Liste A+++++ — cinq étoiles par écran

Cycle du 2026-12-04. Gel de lancement : **1.0.30**, build iOS **104**, build tvOS **24**, en attente des essais de Mohamed sur appareil.

Cette liste ne note pas l’application. Une case cochée veut dire qu’une personne l’a vue marcher sur l’appareil nommé, pas qu’un test automatique a passé. Rien ici n’autorise un build, une soumission, ni une fusion.

Cinq étoiles, pour chaque écran : on ouvre, on lit, on entend, on ne perd pas un chiffre, on revient en arrière, et un proche peut s’en servir sans mode d’emploi.

## iPhone

- [ ] L’app s’ouvre sans écran blanc prolongé. « Zikru » ou l’accueil apparaît.
- [ ] La prochaine prière montre un temps restant lisible, avec l’unité, et le dernier moment bouge.
- [ ] Refuser la position explique quoi faire. Une ville déjà choisie reste.
- [ ] L’adhan part une seule fois pour une notification. S’il échoue, on peut réessayer.
- [ ] Le compteur : un appui réel fait +1. Un second +1 sans nouvel appui, environ deux secondes plus tard, est le défaut décrit dans `docs/ring-autocount-repro.md`.
- [ ] La bague et la montre ne font pas +2 pour un seul geste. Le total déjà enregistré reste.
- [ ] Coran : ouvrir une sourate, écouter (mode Écouter) Ta-Ha 1 à 5 sans sauter ni rejouer un verset, puis une sourate courte (Al-Kawthar, Al-Asr, Al-Ikhlas).
- [ ] Mémorisation : masquer, révéler, noter. Les cartes déjà suivies sont encore là au second lancement.
- [ ] Dynamic Type agrandi : les titres passent à la ligne, les boutons restent atteignables.
- [ ] VoiceOver lit le prochain horaire et le bouton principal de l’écran ouvert.
- [ ] Rien de religieux nouveau n’est présenté comme vérifié. Le drapeau « à vérifier » est encore visible là où il l’était.

## Apple Watch

- [ ] Le cadran ou l’app s’ouvre et affiche le compteur sans demander un compte.
- [ ] Un tour de couronne ou un tap sur la montre ajoute le bon nombre, une fois.
- [ ] Ce nombre arrive sur l’iPhone sans être compté une seconde fois quand la bague ou le doigt a déjà compté.
- [ ] L’iPhone éteint ou loin : la montre garde son propre total, puis se raccorde sans doublon au retour.
- [ ] Aucun réglage de profil, d’App Group ou de signature n’a été modifié pour cet essai.

## iPad

- [ ] L’app s’ouvre en plein écran et en Split View étroit. Les onglets ou la barre latérale restent utilisables.
- [ ] L’accueil, les horaires et le Coran ne se coupent pas au milieu de l’écran.
- [ ] Écouter un verset : le son sort, Pause et le verset suivant répondent au doigt.
- [ ] Le clavier et le stylet ne lancent pas un second compteur.
- [ ] Rotation portrait / paysage : le texte arabe reste lisible, aucun bouton ne sort de l’écran.

## tvOS

- [ ] Après ouverture, le salon a une cible pour la télécommande. Le focus se voit (fond clair, texte foncé, bord).
- [ ] Coran : les sourates sont lisibles, la première prend le focus, on change de page, Retour ramène au salon.
- [ ] Le verset courant est grand et centré. Pause, Lecture, verset suivant, Retour répondent.
- [ ] L’image d’ambiance couvre l’écran. Le bandeau de dhikr reste dans la largeur.
- [ ] Mémorisation : la tuile est à côté du Coran, le verset est grand, Révéler et Retour répondent. Le Coran de la télé reste gratuit.
- [ ] Rejoindre : un code reçu par e-mail de 6 à 8 chiffres est accepté. Un code famille n’est pas envoyé comme un code e-mail.
- [ ] Rien ne part en lecture tout seul au simple survol du focus.

## Mac

Le Mac visé est l’app iPad sur Apple Silicon, la même fiche que l’iPhone. Ce n’est pas une app Mac à fenêtres.

- [ ] L’app s’ouvre depuis le Launchpad ou les applications, sans installation séparée.
- [ ] L’accueil et les horaires tiennent dans la fenêtre iPad. Le pointeur atteint les boutons.
- [ ] Écouter un verset : le son sort des haut-parleurs ou du casque du Mac. Pause répond au clic.
- [ ] Le clavier ne fait pas défiler le compteur tout seul.
- [ ] Une bague branchée au Mac, si on l’essaie : un clic physique, un +1. Sinon, noter « pas essayé », sans cocher.
- [ ] Fermer la fenêtre et rouvrir : les comptes et la dernière lecture sont encore là.

## Commun aux cinq

- [ ] Aucune donnée utilisateur n’a été effacée par l’essai (compteur, cartes de mémorisation, lieu, réglages).
- [ ] Aucun écran payant nouveau. Le gratuit d’hier est encore gratuit.
- [ ] Pas de capture d’écran publiée tant que Mohamed n’a pas dit que l’essai est bon.
