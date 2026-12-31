// Lot 2.7 : pas de LiveKit/WebRTC ni de micro tant que les appels sont fermés. WAV d’interface seulement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
for (const name of ['livekit-client', '@livekit/react-native', '@livekit/react-native-webrtc', '@config-plugins/react-native-webrtc']) {
  assert.equal(pkg.dependencies[name], undefined, name);
}
const app = JSON.parse(read('app.json'));
assert.equal(app.expo.android.permissions.includes('android.permission.RECORD_AUDIO'), false);
assert.ok(app.expo.android.blockedPermissions.includes('android.permission.RECORD_AUDIO'));
assert.equal(app.expo.ios.infoPlist.NSMicrophoneUsageDescription, undefined);
assert.equal(JSON.stringify(app).includes('livekit'), false);
assert.equal(JSON.stringify(app).includes('webrtc'), false);
assert.match(read('app.config.js'), /with-abi-splits/);
assert.match(read('src/app/call.tsx'), /ne sont pas encore ouverts/);
assert.equal(/livekit-client/.test(read('src/components/call/call-screen.tsx')), false);
console.log('alleger ok');
