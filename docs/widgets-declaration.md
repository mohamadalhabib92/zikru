# Déclaration des widgets — preuve de prebuild

`android/` et `ios/` ne sont pas versionnés. Cette note reprend le résultat de `npx expo prebuild` du 29 décembre 2026, sans build signé.

## Android

Le manifeste généré `android/app/src/main/AndroidManifest.xml` déclare les trois receivers :

- `.NextPrayerProvider`, meta-data `android.appwidget.provider` → `@xml/next_prayer_info`
- `.TasbihProvider` → `@xml/tasbih_info`
- `.DailyDhikrProvider` → `@xml/daily_dhikr_info`

Les fichiers `android/app/src/main/res/xml/next_prayer_info.xml`, `tasbih_info.xml` et `daily_dhikr_info.xml` sont présents. Le plugin `expo-widgets` a `enableAndroid: true`.

Test après redémarrage, sur un APK preview : installer, ouvrir l’app une fois, redémarrer le téléphone, appui long sur l’écran d’accueil, Widgets, Zikru. Les trois widgets doivent apparaître. Aucun APK n’a été produit ici : pas de SDK Android sur cette machine, et aucun build EAS.

## iPhone et iPad

Le prebuild iOS crée la cible `ExpoWidgetsTarget`, bundle `com.vibecode.zikru-76mpdv.widgets`, produit `ExpoWidgetsTarget.appex`. Ce bundle est distinct de l’app et de la montre. Un profil de signature pour ce bundle est nécessaire avant un build signé. Les profils existants n’ont pas été touchés.

Les phrases de l’app restent, parce que l’extension est bien générée. Elle n’a pas été testée sur un iPhone ici.
