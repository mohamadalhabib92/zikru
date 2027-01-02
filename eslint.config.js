// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // Hermes 260318099 (RN 0.88) n’a pas Array.prototype.toSorted. Un appel
      // donne « undefined is not a function » sur l’appareil, pas dans Node.
      'no-restricted-properties': [
        'error',
        { object: 'Array', property: 'toSorted', message: 'Array.prototype.toSorted est absent de Hermes RN 0.88.' },
      ],
    },
  },
]);
