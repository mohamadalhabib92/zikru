/**
 * Métadonnées Lot 7 (P0-6) : source, statut, relecteur, licence.
 * N’altère aucun texte arabe, aucune répétition, aucune référence.
 * Le relecteur reste vide tant qu’un nom n’est pas attesté.
 */
import { AQIDA_VERSES } from './aqida-murshid';
import { SEED_CONTENT, TASBIH_PRESETS } from './content';
import { DUAS_LIST } from './duas';
import { RULINGS } from './fiqh-rulings';
import { HADITHS } from './knowledge';
import { NAMES, NAMES_REF } from './names';
import { QURAN_DUAS } from './quran-duas';
import { HAMIDULLAH, MUYASSAR, PICKTHALL, QURANENC, QURAN_TEXT_SOURCE } from './quran-licenses';
import { TAFSIRS } from './quran-reader-data';
import { RECITERS } from './recitation';
import { storeRelease } from './release-content';
import { ramadanRows } from './review-ramadan';
import { SALAWAT } from './salawat';
import { ADILLA, FORMULAS } from './tijani';

export type ContentReviewStatus = 'validé' | 'en relecture';
export type ContentLicenseStatus = 'confirmée' | 'non confirmée' | 'accord écrit requis';

export type ContentMeta = {
  id: string;
  catalog: string;
  source: string;
  status: ContentReviewStatus;
  reviewer: string;
  license: ContentLicenseStatus;
  arabic: string;
  question: string;
};

const pending = (
  id: string,
  catalog: string,
  source: string,
  license: ContentLicenseStatus,
  arabic: string,
  question: string,
): ContentMeta => ({
  id,
  catalog,
  source,
  status: 'en relecture',
  reviewer: '',
  license,
  arabic,
  question,
});

const allowed = (
  id: string,
  catalog: string,
  source: string,
  arabic: string,
  question: string,
): ContentMeta => ({
  id,
  catalog,
  source,
  status: 'validé',
  reviewer: '',
  license: 'confirmée',
  arabic,
  question,
});

let cache: ContentMeta[] | null = null;

/** Registre de tous les contenus religieux suivis. Les catalogues d’origine restent intacts. */
export function allContentMeta(): ContentMeta[] {
  if (cache) return cache;
  const items: ContentMeta[] = [];

  items.push(
    allowed(
      'quran:tanzil-simple',
      'quran',
      `${QURAN_TEXT_SOURCE.name} — ${QURAN_TEXT_SOURCE.licence} — ${QURAN_TEXT_SOURCE.url}`,
      '',
      'Le texte Tanzil Simple embarqué peut-il rester la source arabe de la version store, avec attribution et lien tanzil.net ?',
    ),
  );
  items.push(
    allowed(
      'quran:tanzil-uthmani',
      'quran',
      'Tanzil Quran Text (Uthmani, version 1.1), CC BY 3.0, https://tanzil.net/docs/text_license',
      '',
      'Le texte Tanzil Uthmani embarqué peut-il rester la lecture mushaf de la version store, sans modification ?',
    ),
  );
  items.push(
    allowed(
      'translation:en.pickthall',
      'translation',
      `${PICKTHALL.citation} — Project Gutenberg eBook 16955, « Public domain in the USA. » https://www.gutenberg.org/ebooks/16955`,
      '',
      'Pickthall 1930 peut-il rester la seule traduction du Coran dans la version store, hors texte arabe ?',
    ),
  );
  items.push(
    pending(
      'translation:fr.hamidullah',
      'translation',
      HAMIDULLAH.citation,
      'accord écrit requis',
      '',
      'La traduction Hamidullah a-t-elle un accord écrit pour une app avec offre Premium ? Sinon elle reste masquée en store.',
    ),
  );
  items.push(
    pending(
      'translation:ar.muyassar',
      'translation',
      MUYASSAR.citation,
      'accord écrit requis',
      '',
      'At-Tafsir al-Muyassar (Complexe du Roi Fahd) a-t-il une licence confirmée pour une app commerciale ?',
    ),
  );
  const seenQe = new Set<string>();
  for (const ed of Object.values(QURANENC)) {
    if (seenQe.has(ed.id)) continue;
    seenQe.add(ed.id);
    items.push(
      pending(
        `translation:${ed.id}`,
        'translation',
        ed.citation,
        'accord écrit requis',
        '',
        `L’édition ${ed.label} (${ed.id}) a-t-elle un accord écrit distinct des conditions publiques QuranEnc, pour une app Premium ?`,
      ),
    );
  }

  for (const t of TAFSIRS) {
    items.push(
      pending(
        `tafsir:${t.id}`,
        'tafsir',
        t.src,
        'accord écrit requis',
        '',
        `Le tafsir ${t.name} (${t.src}) peut-il être affiché dans une app avec offre Premium ?`,
      ),
    );
  }

  for (const r of RECITERS) {
    items.push(
      pending(
        `reciter:${r.id}`,
        'reciter',
        `${r.name} — ${r.license} — ${r.pageUrl}`,
        'non confirmée',
        '',
        `La récitation de ${r.name} (${r.folder}) a-t-elle une licence écrite pour une app Premium ? EveryAyah ne publie pas de licence site pour les MP3.`,
      ),
    );
  }
  items.push(
    pending(
      'reciter:kahf-alafasy-mp3quran',
      'reciter',
      'Sourate al-Kahf : cdn.mp3quran.net (Alafasy) et secours cdn.islamic.network',
      'non confirmée',
      '',
      'L’audio al-Kahf (mp3quran.net / Islamic Network) a-t-il une licence confirmée pour une app Premium ?',
    ),
  );

  for (const d of DUAS_LIST) {
    items.push(
      pending(
        `duas:${d.id}`,
        'duas',
        d.ref,
        'non confirmée',
        d.ar,
        `Le texte arabe, la référence « ${d.ref} »${d.reps ? ` et le nombre de répétitions (${d.reps})` : ''} de « ${d.title} » sont-ils à conserver tels quels ?`,
      ),
    );
  }
  for (const h of HADITHS) {
    items.push(
      pending(
        `hadiths:${h.id}`,
        'hadiths',
        h.ref,
        'non confirmée',
        h.ar,
        `Le texte arabe et la référence « ${h.ref} » du hadith « ${h.topic} » sont-ils à conserver tels quels ?`,
      ),
    );
  }
  for (const s of SALAWAT) {
    items.push(
      pending(
        `salawat:${s.id}`,
        'salawat',
        s.ref,
        'non confirmée',
        s.ar,
        `Le texte arabe et la référence « ${s.ref} » de « ${s.title} » sont-ils à conserver tels quels ?`,
      ),
    );
  }
  for (const n of NAMES) {
    items.push(
      pending(
        `names:${n.n}`,
        'names',
        NAMES_REF,
        'non confirmée',
        n.ar,
        `Le nom n° ${n.n} de l’énumération at-Tirmidhī 3507 est-il à conserver tel quel (graphie et rang) ?`,
      ),
    );
  }
  for (const q of QURAN_DUAS) {
    items.push(
      pending(
        `quran-duas:${q.id}`,
        'quran-duas',
        `Coran ${q.ref} — arabe cité ; sens Hamidullah / Pickthall selon l’édition`,
        'non confirmée',
        q.ar,
        `Le découpage et le texte arabe de la du‘a coranique ${q.ref} sont-ils à conserver tels quels ?`,
      ),
    );
  }
  for (const f of Object.values(FORMULAS)) {
    items.push(
      pending(
        `tijani:${f.id}`,
        'tijani',
        f.sources.map((s) => `${s.title} — ${s.ref}`).join(' · ') || 'Tradition tijanie — sources dans tijani-sources.ts',
        'non confirmée',
        f.ar,
        `La formule « ${f.title} » (texte, translittération, comptes du wird) est-elle conforme à l’enseignement reçu ?`,
      ),
    );
  }
  ADILLA.forEach((a, i) => {
    items.push(
      pending(
        `tijani:adilla:${i}`,
        'tijani',
        a.ref,
        'non confirmée',
        '',
        `La preuve « ${a.topic} » (${a.ref}) est-elle à conserver telle quelle ?`,
      ),
    );
  });
  for (const r of RULINGS) {
    items.push(
      pending(
        `fiqh:${r.id}`,
        'fiqh',
        `${r.source.book} — ${r.source.chapter}, ${r.source.page}. ${r.source.edition}`,
        'non confirmée',
        r.textAr,
        `Le jugement ${r.id} (${r.school} / ${r.topic}) et son extrait arabe sont-ils à conserver tels quels ?`,
      ),
    );
  }
  items.push(
    pending(
      'akhdari:matn',
      'akhdari',
      'Mukhtaṣar al-Akhdarī — assets/fiqh/CREDITS.md (édition vocalisée fournie pour Zikru)',
      'non confirmée',
      '',
      'Le matn d’al-Akhdarī embarqué peut-il être publié tel quel après relecture savante ?',
    ),
  );
  for (const v of AQIDA_VERSES) {
    items.push(
      pending(
        `aqida:${v.n}`,
        'aqida',
        'Guiding Helper Foundation, al-Murshid al-Muʿīn, révision arabe du 20 février 2004',
        'confirmée',
        v.arabic,
        `Le vers ${v.n} d’Ibn ʿĀshir (arabe de l’édition citée) est-il à conserver tel quel ? La traduction Zikru reste à relire.`,
      ),
    );
  }
  for (const row of ramadanRows()) {
    items.push(
      pending(
        row.uid.startsWith('ramadan:') ? row.uid : `ramadan:${row.uid}`,
        'ramadan',
        row.source || 'Mode Ramadan — fiche de relecture interne',
        'non confirmée',
        row.arabic,
        row.note || `La mention Ramadan « ${row.title} » est-elle à conserver telle quelle ?`,
      ),
    );
  }
  const seenTasbih = new Set<string>();
  for (const p of [...TASBIH_PRESETS, ...SEED_CONTENT]) {
    if (seenTasbih.has(p.id)) continue;
    seenTasbih.add(p.id);
    items.push(
      pending(
        `tasbih:${p.id}`,
        'tasbih',
        p.source,
        'non confirmée',
        p.arabic,
        `La formule de compteur « ${p.id} » (arabe et source) est-elle à conserver telle quelle ?`,
      ),
    );
  }

  cache = items;
  return items;
}

export function contentMeta(id: string): ContentMeta | undefined {
  return allContentMeta().find((x) => x.id === id);
}

/** En store : uniquement validé ET licence confirmée. Hors store : tout reste visible. */
export function contentVisible(meta: ContentMeta, release = storeRelease()): boolean {
  if (!release) return true;
  return meta.status === 'validé' && meta.license === 'confirmée';
}

export function idVisible(id: string, release = storeRelease()): boolean {
  const meta = contentMeta(id);
  if (!meta) return !release;
  return contentVisible(meta, release);
}

export function filterVisible<T>(items: readonly T[], idOf: (item: T) => string, release = storeRelease()): T[] {
  if (!release) return [...items];
  return items.filter((item) => idVisible(idOf(item), release));
}

export function storeTranslationIds(): string[] {
  return ['en.pickthall'];
}

export function shownDuas(release = storeRelease()) {
  return filterVisible(DUAS_LIST, (d) => `duas:${d.id}`, release);
}
export function shownHadiths(release = storeRelease()) {
  return filterVisible(HADITHS, (h) => `hadiths:${h.id}`, release);
}
export function shownSalawat(release = storeRelease()) {
  return filterVisible(SALAWAT, (s) => `salawat:${s.id}`, release);
}
export function shownNames(release = storeRelease()) {
  return filterVisible(NAMES, (n) => `names:${n.n}`, release);
}
export function shownQuranDuas(release = storeRelease()) {
  return filterVisible(QURAN_DUAS, (q) => `quran-duas:${q.id}`, release);
}
export function shownReciters(release = storeRelease()) {
  return filterVisible(RECITERS, (r) => `reciter:${r.id}`, release);
}
export function shownRulings(release = storeRelease()) {
  return filterVisible(RULINGS, (r) => `fiqh:${r.id}`, release);
}
export function recitationAllowed(release = storeRelease()): boolean {
  return shownReciters(release).length > 0;
}

/** Découpe un CSV complet (champs éventuellement multilignes). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cur);
      cur = '';
    } else if (c === '\n') {
      row.push(cur);
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
      cur = '';
    } else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) {
    row.push(cur);
    if (row.some((x) => x !== '')) rows.push(row);
  }
  return rows;
}

/** Découpe une ligne CSV (guillemets doublés). */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
