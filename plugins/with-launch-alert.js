const { withAppDelegate } = require('expo/config-plugins');

const MARKER = 'ZikruLaunchAlert.start()';

/**
 * Réinjecte l’appel dans l’AppDelegate Swift à chaque prebuild.
 * NSClassFromString évite d’importer le pod : la classe est liée par le module local.
 */
function withLaunchAlert(config) {
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('with-launch-alert attend un AppDelegate Swift');
    }
    let contents = cfg.modResults.contents;
    if (!contents.includes(MARKER)) {
      const anchor = 'return super.application(application, didFinishLaunchingWithOptions: launchOptions)';
      if (!contents.includes(anchor)) {
        throw new Error('with-launch-alert : point d’insertion AppDelegate introuvable');
      }
      const call = [
        '// ZikruLaunchAlert.start()',
        '    if let alert = NSClassFromString("ZikruLaunchAlert") as? NSObject.Type {',
        '      alert.perform(NSSelectorFromString("start"))',
        '    }',
      ].join('\n');
      contents = contents.replace(anchor, `${call}\n    ${anchor}`);
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = withLaunchAlert;
