const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');
const { INTERNAL_ROUTE_FILES, STORE_BLOCKED_STUB } = require('./scripts/internal-route-files.cjs');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const storeRelease = process.env.EXPO_PUBLIC_STORE_RELEASE === '1';
const blocked = new Set(INTERNAL_ROUTE_FILES.map((rel) => path.resolve(__dirname, rel)));
const stub = path.resolve(__dirname, STORE_BLOCKED_STUB);

// Build-time : Metro n’exclut pas le nom de route du routeur fichier, mais il
// n’embarque plus le module interne. Le stub redirige vers Réglages.
// Sans EXPO_PUBLIC_STORE_RELEASE=1, la résolution reste celle d’Expo.
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolved = upstream
    ? upstream(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
  if (
    storeRelease &&
    resolved &&
    resolved.type === 'sourceFile' &&
    blocked.has(path.resolve(resolved.filePath))
  ) {
    return { type: 'sourceFile', filePath: stub };
  }
  return resolved;
};

module.exports = config;
