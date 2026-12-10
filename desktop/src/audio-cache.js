const crypto = require('crypto');
const path = require('path');

/** Hôtes de récitation déjà utilisés par l'app. Rien d'autre n'est mis en cache. */
const AUDIO_HOSTS = new Set(['verses.quran.foundation', 'audio.qurancdn.com', 'verses.quran.com', 'everyayah.com', 'cdn.islamic.network']);

function isRecitationUrl(raw) {
  let url;
  try {
    url = typeof raw === 'string' ? new URL(raw) : raw;
  } catch {
    return false;
  }
  if (!url || url.protocol !== 'https:') return false;
  if (!AUDIO_HOSTS.has(url.hostname)) return false;
  return url.pathname.toLowerCase().endsWith('.mp3');
}

/**
 * Fichier de cache stable, toujours dans `dir`. Le nom est un condensé :
 * l'URL ne devient jamais un chemin.
 */
function cacheFile(dir, raw) {
  const name = crypto.createHash('sha256').update(String(raw)).digest('hex') + '.mp3';
  const root = path.resolve(dir);
  const file = path.resolve(root, name);
  const relativePath = path.relative(root, file);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    throw new Error('cache audio hors dossier');
  }
  return file;
}

/**
 * Une seule plage, comme le service worker de la PWA (y compris le suffixe Safari).
 * null = pas de plage (fichier entier). 'unsatisfiable' = 416.
 */
function parseByteRange(header, size) {
  if (header == null || header === '') return null;
  const value = String(header).trim();
  if (value.includes(',')) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!match || (match[1] === '' && match[2] === '')) return 'unsatisfiable';
  let start;
  let end;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Number(match[2]);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= size) {
    return 'unsatisfiable';
  }
  return { start, end: Math.min(end, size - 1) };
}

function audioHeaders(size, range) {
  const common = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
  };
  if (range === 'unsatisfiable') {
    return { status: 416, headers: { ...common, 'Content-Range': `bytes */${size}` } };
  }
  if (!range) {
    return { status: 200, headers: { ...common, 'Content-Length': String(size) }, start: 0, end: size - 1 };
  }
  const length = range.end - range.start + 1;
  return {
    status: 206,
    headers: {
      ...common,
      'Content-Length': String(length),
      'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
    },
    start: range.start,
    end: range.end,
  };
}

module.exports = {
  AUDIO_HOSTS,
  isRecitationUrl,
  cacheFile,
  parseByteRange,
  audioHeaders,
};
