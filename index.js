// Filet avant Expo Router : une erreur fatale pendant le premier require
// ne doit pas partir vers le gestionnaire natif avant que le garde soit posé.
require('./src/lib/launch-guard');
require('expo-router/entry');
