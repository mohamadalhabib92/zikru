/** Liens de cercle. Le code reste celui de l’invitation, 10 caractères, non séquentiel. */
export const CIRCLE_LINK_HOST = 'go.zikru.app';

export function circleInviteUrl(code: string): string {
  return `https://${CIRCLE_LINK_HOST}/c/${code.trim().toUpperCase()}`;
}

export function circleAppUrl(code: string): string {
  return `zikru://join?code=${code.trim().toUpperCase()}`;
}

/** Extrait le code d’un lien https://go.zikru.app/c/CODE ou zikru://join?code= / zikru://c/CODE. */
export function parseCircleLink(raw: string): string | null {
  const text = raw.trim();
  try {
    const url = new URL(text);
    if (url.protocol === 'https:' && url.hostname === CIRCLE_LINK_HOST) {
      const m = /^\/c\/([A-Za-z0-9]{8,10})\/?$/.exec(url.pathname);
      return m ? m[1].toUpperCase() : null;
    }
    if (url.protocol === 'zikru:') {
      const code = url.searchParams.get('code');
      if (code && /^[A-Za-z0-9]{8,10}$/.test(code)) return code.toUpperCase();
      const path = `${url.hostname}${url.pathname}`.replace(/^\/+/, '');
      const m = /^c\/([A-Za-z0-9]{8,10})\/?$/.exec(path) || /^join\/([A-Za-z0-9]{8,10})\/?$/.exec(path);
      return m ? m[1].toUpperCase() : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** Créer puis inviter : ouvrir, créer, partager. */
export const CIRCLE_INVITE_GESTURES = ['ouvrir', 'creer', 'partager'] as const;
