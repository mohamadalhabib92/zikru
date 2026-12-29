const { withAppBuildGradle } = require('expo/config-plugins');

/** AAB : un découpage par architecture, densité et langue. Play sert ensuite le morceau utile. */
function withAbiSplits(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes('zikruAbiSplits')) return mod;
    mod.modResults.contents += `
// zikruAbiSplits
android {
    bundle {
        abi { enableSplit = true }
        density { enableSplit = true }
        language { enableSplit = true }
    }
}
`;
    return mod;
  });
}

module.exports = withAbiSplits;
