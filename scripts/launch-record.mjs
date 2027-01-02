/**
 * Même règle que ZikruLaunchAlert : un enregistrement n’est relu que s’il porte
 * le CFBundleVersion et la version du build courant. Un texte brut d’un build
 * précédent est jeté. Copier, Fermer, ou un lancement sain effacent l’enregistrement.
 */
export const HEALTHY_CLEAR_SECONDS = 5;

export function encodeLaunchRecord(text, current) {
  return JSON.stringify({ build: current.build, version: current.version, text });
}

export function readLaunchRecord(raw, current) {
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || parsed.build !== current.build || parsed.version !== current.version) return null;
  const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
  return text || null;
}

export function createLaunchStore(current) {
  let raw = null;
  let shown = false;
  return {
    seed(value) {
      raw = value;
    },
    launch() {
      const text = readLaunchRecord(raw, current);
      if (!text) raw = null;
      return text;
    },
    record(text) {
      raw = encodeLaunchRecord(text, current);
    },
    dismiss() {
      shown = true;
      raw = null;
    },
    healthyClear() {
      raw = null;
    },
    snapshot() {
      return { raw, shown, text: readLaunchRecord(raw, current) };
    },
  };
}
