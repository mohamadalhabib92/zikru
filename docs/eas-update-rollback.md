# Mises à jour à distance et retour arrière

EAS Update est configuré avec `runtimeVersion` en politique `appVersion`. Une mise à jour JavaScript ne s’applique qu’à la même version d’application (`1.0.30` tant que cette version ne change pas).

Aucune mise à jour n’est publiée en production dans ce lot. Ne pas lancer `eas update` vers le canal de production sans décision de Mohamed.

## Retour arrière

1. Sur expo.dev, ouvrir le projet Zikru, puis Updates.
2. Republier la mise à jour précédente sur le même canal, ou publier une mise à jour qui rétablit le bundle précédent.
3. Les appareils prennent la mise à jour au prochain lancement. Les données locales (compteurs, réglages, lectures) ne sont pas effacées.
4. Si la mise à jour empêche l’ouverture, le binaire déjà installé reste utilisable après désinstallation de la mise à jour côté service : republier le bundle précédent. Un nouveau binaire n’est nécessaire que si le code natif a changé.

Le canal de production ne doit pas recevoir de mise à jour tant que ce retour arrière n’a pas été vérifié sur un canal interne.
