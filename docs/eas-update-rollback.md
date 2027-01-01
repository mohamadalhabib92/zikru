# Mises à jour à distance et retour arrière

EAS Update est **désactivé temporairement** (`updates.enabled: false`, donc `EXUpdatesEnabled` faux dans le binaire) pour iOS, tvOS et Android. Le binaire n’interroge pas le serveur au lancement et n’applique pas la récupération d’erreur d’`expo-updates`. Une erreur JavaScript fatale reste alors un rapport lisible, au lieu de l’abort opaque `ErrorRecovery`.

La configuration reste en place pour une réactivation plus tard, uniquement après décision de Mohamed :

- `runtimeVersion` en politique `appVersion` : une mise à jour JavaScript ne s’applique qu’à la même version d’application (`1.0.30` tant que cette version ne change pas).
- URL : `https://u.expo.dev/92e1bb51-c48f-41ed-9131-13a6ed6bdb22`
- `checkAutomatically`: `ON_LOAD`
- `fallbackToCacheTimeout`: `0`

Pour réactiver : remettre `updates.enabled` à `true` dans `app.json`, reconstruire le binaire, puis seulement ensuite publier une mise à jour. Ne pas lancer `eas update` vers le canal de production sans cette décision.

Aucune mise à jour n’est publiée en production dans ce lot.

## Retour arrière

1. Sur expo.dev, ouvrir le projet Zikru, puis Updates.
2. Republier la mise à jour précédente sur le même canal, ou publier une mise à jour qui rétablit le bundle précédent.
3. Les appareils prennent la mise à jour au prochain lancement, seulement si `expo-updates` a été réactivé dans le binaire. Les données locales (compteurs, réglages, lectures) ne sont pas effacées.
4. Si la mise à jour empêche l’ouverture, le binaire déjà installé reste utilisable après désinstallation de la mise à jour côté service : republier le bundle précédent. Un nouveau binaire n’est nécessaire que si le code natif a changé.

Le canal de production ne doit pas recevoir de mise à jour tant que ce retour arrière n’a pas été vérifié sur un canal interne.
