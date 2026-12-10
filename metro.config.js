const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const store = process.env.EXPO_PUBLIC_STORE_RELEASE === '1';

if (store) {
  const stubs = {
    'legacy-sources': path.join(__dirname, 'src/lib/stubs/legacy-sources.ts'),
    'quran-enc': path.join(__dirname, 'src/lib/stubs/quran-enc.ts'),
    'quran-dua-enc': path.join(__dirname, 'src/lib/stubs/quran-dua-enc.ts'),
  };
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const name = String(moduleName).replace(/\\/g, '/');
    for (const [key, file] of Object.entries(stubs)) {
      if (name === `./${key}` || name.endsWith(`/${key}`) || name.endsWith(`/${key}.ts`)) {
        return { type: 'sourceFile', filePath: file };
      }
    }
    return context.resolveRequest(context, moduleName, platform);
  };
}

module.exports = config;
