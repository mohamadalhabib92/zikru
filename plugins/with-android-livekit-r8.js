const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * @livekit/react-native-webrtc 150.1.1 garde livekit.org.jni_zero.** mais
 * n’ajoute pas -dontwarn. R8 échoue alors sur JniZeroJni, référencé et absent
 * du classpath. On n’élève pas le paquet LiveKit : 150.2.0 renomme le natif.
 */
const RULE = '-dontwarn livekit.org.jni_zero.**';

function appendDontwarn(contents) {
  if (contents.includes(RULE)) return contents;
  const prefix = contents.length === 0 || contents.endsWith('\n') ? contents : `${contents}\n`;
  return `${prefix}${RULE}\n`;
}

function withAndroidLivekitR8(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      if (cfg.modRequest.introspect) return cfg;
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      if (!fs.existsSync(file)) return cfg;
      const current = fs.readFileSync(file, 'utf8');
      const next = appendDontwarn(current);
      if (next !== current) fs.writeFileSync(file, next);
      return cfg;
    },
  ]);
}

module.exports = withAndroidLivekitR8;
module.exports.RULE = RULE;
module.exports.appendDontwarn = appendDontwarn;
