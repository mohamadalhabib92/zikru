/**
 * Cartes verticales 9:16 (1080×1920) pour TikTok, Instagram Stories et WhatsApp.
 * Mise en page pure : aucun DOM, aucune capture. Le filigrane « Zikru » reste
 * dans le pied de carte, sous le texte. Les sens religieux ne sont pas inventés ici :
 * l’appelant fournit le texte déjà sourcé, et peut marquer « à vérifier ».
 */
import { canEmbedTranslation } from './quran-licenses';

export const SHARE_CARD_W = 1080;
export const SHARE_CARD_H = 1920;
/** 9/16 exactement : 1080×1920. */
export const SHARE_CARD_ASPECT = 9 / 16;
export const SHARE_WATERMARK = 'Zikru';
export const SHARE_PAD_X = 96;
export const SHARE_INNER_W = SHARE_CARD_W - SHARE_PAD_X * 2;
export const SHARE_PAD_TOP = 128;
/** Dernier pixel de contenu : le pied (source + filigrane) commence après. */
export const SHARE_CONTENT_LIMIT = 1688;
export const SHARE_WATERMARK_TOP = 1816;
export const SHARE_MIN_ARABIC = 42;
export const SHARE_MAX_ARABIC = 84;

export type ShareCardLang = 'fr' | 'en' | 'ar';
export type ShareCardKind = 'verse' | 'dhikr' | 'iftar';

export type ShareCardDraft = {
  kind: ShareCardKind;
  arabic?: string;
  /** Nom latin de la sourate (FR / EN). */
  surahName?: string;
  /** Nom arabe de la sourate (carte AR). */
  surahNameAr?: string;
  surah?: number;
  ayah?: number;
  /** Titre court (nom d’une composition, par exemple). */
  reference?: string;
  transliteration?: string;
  /** Sens déjà fourni. Absent = non affiché (licence ou langue). */
  meaning?: Partial<Record<ShareCardLang, string>>;
  /** Citation du texte arabe (Tanzil, etc.). */
  textCredit?: string;
  /** Citation de la traduction, par langue, seulement si elle est incrustable. */
  translationCredit?: Partial<Record<ShareCardLang, string>>;
  /** Référence (hadith, source de dhikr). Affichée telle quelle. */
  source?: string;
  /** Mention discrète « à vérifier », pour toutes les langues ou par langue. */
  toReview?: boolean | Partial<Record<ShareCardLang, boolean>>;
  ramadanDay?: number;
  ramadanYear?: number;
  iftarTime?: string;
  suhurTime?: string;
  /** Message personnel, carte iftar seulement. */
  personal?: string;
};

export type CardRole = 'kicker' | 'title' | 'times' | 'personal' | 'arabic' | 'latin' | 'review' | 'source' | 'watermark';

export type CardBlock = {
  id: string;
  role: CardRole;
  text: string;
  lines: string[];
  fontSize: number;
  lineHeight: number;
  rtl: boolean;
  top: number;
  height: number;
  /** Or atténué pour le filigrane. */
  opacity: number;
};

export type ShareCardModel = {
  kind: ShareCardKind;
  lang: ShareCardLang;
  rtl: boolean;
  dark: boolean;
  width: number;
  height: number;
  aspect: number;
  watermark: typeof SHARE_WATERMARK;
  watermarkTop: number;
  contentBottom: number;
  truncated: boolean;
  arabicFontSize: number;
  kicker: string;
  title: string;
  times: string;
  personal: string;
  arabic: string;
  latin: string;
  review: string;
  source: string;
  blocks: CardBlock[];
};

const COPY = {
  fr: {
    verse: 'Verset',
    dhikr: 'Dhikr',
    iftar: 'Iftar',
    yearDay: (y: number, n: number) => `Ramadan ${y} · jour ${n}`,
    day: (n: number) => `Ramadan · jour ${n}`,
    year: (y: number) => `Ramadan ${y}`,
    ramadan: 'Ramadan',
    iftarAt: (t: string) => `Iftar · ${t}`,
    suhurAt: (t: string) => `Suhur · ${t}`,
    text: (s: string) => `Texte : ${s}`,
    tr: (s: string) => `Traduction : ${s}`,
    review: 'à vérifier',
  },
  en: {
    verse: 'Verse',
    dhikr: 'Dhikr',
    iftar: 'Iftar',
    yearDay: (y: number, n: number) => `Ramadan ${y} · day ${n}`,
    day: (n: number) => `Ramadan · day ${n}`,
    year: (y: number) => `Ramadan ${y}`,
    ramadan: 'Ramadan',
    iftarAt: (t: string) => `Iftar · ${t}`,
    suhurAt: (t: string) => `Suhur · ${t}`,
    text: (s: string) => `Text: ${s}`,
    tr: (s: string) => `Translation: ${s}`,
    review: 'To be checked',
  },
  ar: {
    verse: 'آية',
    dhikr: 'ذكر',
    iftar: 'إفطار',
    yearDay: (y: number, n: number) => `رمضان ${y} · اليوم ${n}`,
    day: (n: number) => `رمضان · اليوم ${n}`,
    year: (y: number) => `رمضان ${y}`,
    ramadan: 'رمضان',
    iftarAt: (t: string) => `الإفطار · ${t}`,
    suhurAt: (t: string) => `السحور · ${t}`,
    text: (s: string) => `النص: ${s}`,
    tr: (s: string) => `الترجمة: ${s}`,
    review: 'للمراجعة',
  },
} as const;

const COMBINING = /[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed\u08d4-\u08ff]/i;

/** Largeur approximative, stable, sans mesure canvas. Les signes diacritiques ne comptent pas. */
export function glyphUnits(ch: string): number {
  if (COMBINING.test(ch)) return 0;
  if (ch === ' ' || ch === '\u00a0' || ch === '\t') return 0.33;
  const c = ch.codePointAt(0) ?? 0;
  if ((c >= 0x0600 && c <= 0x06ff) || (c >= 0x0750 && c <= 0x077f)) return 0.62;
  if ((c >= 0xfb50 && c <= 0xfdff) || (c >= 0xfe70 && c <= 0xfeff)) return 0.72;
  if (c > 0xff) return 0.68;
  return 0.56;
}

export function textWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) w += glyphUnits(ch) * fontSize;
  return w;
}

export function cardLangOf(ui: string | null | undefined): ShareCardLang {
  if (ui === 'en' || ui === 'ar' || ui === 'fr') return ui;
  return 'fr';
}

/** Sens d’un verset incrustable, selon l’édition. Rien si la licence n’est pas vérifiée. */
export function verseMeaning(text: string | undefined, editionId: string | undefined, embed: boolean): Partial<Record<ShareCardLang, string>> {
  const t = text?.trim();
  if (!t || !embed || !editionId || !canEmbedTranslation(editionId)) return {};
  if (editionId.startsWith('en.')) return { en: t };
  if (editionId.startsWith('fr.') || editionId.includes('french')) return { fr: t };
  if (editionId.startsWith('ar.')) return { ar: t };
  return {};
}

export type DhikrPart = { ar?: string; tr?: string; fr?: string; en?: string; arMeaning?: string; unverified?: boolean };

/** Carte dhikr à partir d’une ou plusieurs formules. Le français n’est pas recopié en anglais. */
export function dhikrCardDraft(title: string, parts: DhikrPart[]): ShareCardDraft {
  const join = (pick: (p: DhikrPart) => string | undefined, sep: string) => parts.map((p) => pick(p)?.trim()).filter((s): s is string => !!s).join(sep);
  return {
    kind: 'dhikr',
    arabic: join((p) => p.ar, '\n'),
    transliteration: join((p) => p.tr, ' · '),
    meaning: {
      fr: join((p) => p.fr, ' · ') || undefined,
      en: join((p) => p.en, ' · ') || undefined,
      ar: join((p) => p.arMeaning, ' · ') || undefined,
    },
    reference: title.trim() || undefined,
    source: title.trim() || undefined,
    toReview: parts.some((p) => p.unverified),
  };
}

function clean(s: string | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

/** Comme `clean`, mais conserve les sauts de ligne voulus (formules successives, translittération puis sens). */
function cleanBlock(s: string | undefined): string {
  return (s ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function reviewOn(draft: ShareCardDraft, lang: ShareCardLang): boolean {
  if (typeof draft.toReview === 'boolean') return draft.toReview;
  return !!draft.toReview?.[lang];
}

function meaningOf(draft: ShareCardDraft, lang: ShareCardLang): string {
  if (draft.kind === 'verse' && lang === 'ar') return '';
  return clean(draft.meaning?.[lang]);
}

function latinOf(draft: ShareCardDraft, lang: ShareCardLang): string {
  const meaning = meaningOf(draft, lang);
  const tr = lang === 'ar' ? '' : clean(draft.transliteration);
  return [tr, meaning].filter(Boolean).join('\n');
}

function verseTitle(draft: ShareCardDraft, lang: ShareCardLang): string {
  const name = clean(lang === 'ar' ? draft.surahNameAr || draft.surahName : draft.surahName || draft.surahNameAr);
  const ref = draft.surah && draft.ayah ? `${draft.surah}:${draft.ayah}` : '';
  return [name, ref].filter(Boolean).join(' · ');
}

function iftarTitle(draft: ShareCardDraft, lang: ShareCardLang): string {
  const c = COPY[lang];
  if (draft.ramadanYear && draft.ramadanDay) return c.yearDay(draft.ramadanYear, draft.ramadanDay);
  if (draft.ramadanDay) return c.day(draft.ramadanDay);
  if (draft.ramadanYear) return c.year(draft.ramadanYear);
  return c.ramadan;
}

function timesOf(draft: ShareCardDraft, lang: ShareCardLang): string {
  if (draft.kind !== 'iftar') return '';
  const c = COPY[lang];
  const iftar = clean(draft.iftarTime);
  const suhur = clean(draft.suhurTime);
  return [iftar ? c.iftarAt(iftar) : '', suhur ? c.suhurAt(suhur) : ''].filter(Boolean).join(' · ');
}

function sourceOf(draft: ShareCardDraft, lang: ShareCardLang): string {
  const c = COPY[lang];
  const parts: string[] = [];
  const credit = clean(draft.textCredit);
  if (credit) parts.push(c.text(credit));
  const shown = !!meaningOf(draft, lang);
  const tr = shown ? clean(draft.translationCredit?.[lang]) : '';
  if (tr) parts.push(c.tr(tr));
  const src = clean(draft.source);
  if (src && !parts.some((p) => p.includes(src))) parts.push(src);
  return parts.join(' · ');
}

function rtlText(text: string, lang: ShareCardLang): boolean {
  if (lang === 'ar') return true;
  let ar = 0;
  let lat = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    if (c >= 0x0600 && c <= 0x06ff) ar++;
    else if (/[A-Za-zÀ-ÿ]/.test(ch)) lat++;
  }
  return ar > lat;
}

function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r\n/g, '\n').split('\n')) {
    const words = para.split(' ').filter((w) => w.length > 0);
    if (!words.length) continue;
    let cur = '';
    const pushWord = (word: string) => {
      const chunks = breakWord(word, fontSize, maxWidth);
      for (const chunk of chunks) {
        const next = cur ? `${cur} ${chunk}` : chunk;
        if (cur && textWidth(next, fontSize) > maxWidth) {
          out.push(cur);
          cur = chunk;
        } else cur = next;
      }
    };
    for (const w of words) pushWord(w);
    if (cur) out.push(cur);
  }
  return out;
}

function breakWord(word: string, fontSize: number, maxWidth: number): string[] {
  if (textWidth(word, fontSize) <= maxWidth) return [word];
  const chars = [...word];
  const parts: string[] = [];
  let cur = '';
  for (const ch of chars) {
    const next = cur + ch;
    if (cur && textWidth(next, fontSize) > maxWidth) {
      parts.push(cur);
      cur = ch;
    } else cur = next;
  }
  if (cur) parts.push(cur);
  return parts.length ? parts : [word];
}

function ellipsize(line: string, fontSize: number, maxWidth: number): string {
  const ell = '…';
  if (textWidth(line, fontSize) <= maxWidth) return line;
  let s = [...line];
  while (s.length && textWidth(s.join('') + ell, fontSize) > maxWidth) s.pop();
  const cut = s.join('').replace(/\s+$/g, '');
  return `${cut}…`;
}

type Slot = {
  id: string;
  role: CardRole;
  text: string;
  rtl: boolean;
  maxFont: number;
  minFont: number;
  line: number;
  maxLines: number;
  flex: boolean;
  opacity: number;
};

type Measured = { lines: string[]; fontSize: number; lineHeight: number; height: number; truncated: boolean };

function withEllipsis(line: string, fontSize: number): string {
  const base = line.replace(/…+$/u, '').replace(/\s+$/g, '');
  const marked = base ? `${base}…` : '…';
  return textWidth(marked, fontSize) <= SHARE_INNER_W ? marked : ellipsize(marked, fontSize, SHARE_INNER_W);
}

function measure(slot: Slot, fontSize: number): Measured {
  const wrapped = wrapText(slot.text, fontSize, SHARE_INNER_W);
  let lines = wrapped;
  let truncated = false;
  if (lines.length > slot.maxLines) {
    truncated = true;
    lines = lines.slice(0, slot.maxLines);
    const last = lines.length - 1;
    lines[last] = withEllipsis(lines[last], fontSize);
  } else if (lines.length) {
    const last = lines.length - 1;
    const fitted = ellipsize(lines[last], fontSize, SHARE_INNER_W);
    if (fitted !== lines[last]) truncated = true;
    lines[last] = fitted;
  }
  const lineHeight = fontSize * slot.line;
  return { lines, fontSize, lineHeight, height: lines.length * lineHeight, truncated };
}

function layoutSlots(slots: Slot[], area: number): { measured: Measured[]; truncated: boolean } {
  const fonts = new Map(slots.map((s) => [s.id, s.maxFont]));
  const limits = slots.map((s) => s.maxLines);
  let guard = 0;
  const run = () => slots.map((s, i) => measure({ ...s, maxLines: limits[i] }, fonts.get(s.id)!));
  let measured = run();
  const total = () => measured.reduce((a, m) => a + m.height, 0) + 16 * Math.max(0, measured.filter((m) => m.lines.length).length - 1);
  while (total() > area && guard++ < 100) {
    const flex = slots.filter((s) => s.flex && (fonts.get(s.id) ?? 0) > s.minFont);
    const target = flex.find((s) => s.id === 'arabic') ?? flex[0];
    if (target) {
      fonts.set(target.id, (fonts.get(target.id) ?? target.minFont) - 2);
      measured = run();
      continue;
    }
    let cut = false;
    for (const id of ['arabic', 'latin', 'personal', 'title', 'source']) {
      const i = slots.findIndex((s) => s.id === id);
      if (i >= 0 && measured[i].lines.length > 1 && limits[i] > 1) {
        limits[i] -= 1;
        measured = run();
        cut = true;
        break;
      }
    }
    if (!cut) break;
  }
  return { measured, truncated: measured.some((m) => m.truncated) || total() > area };
}

function slot(partial: Slot): Slot {
  return partial;
}

export function buildShareCard(draft: ShareCardDraft, lang: ShareCardLang, dark = false): ShareCardModel {
  const c = COPY[lang];
  const kicker = c[draft.kind];
  const title =
    draft.kind === 'verse' ? verseTitle(draft, lang) : draft.kind === 'iftar' ? iftarTitle(draft, lang) : clean(draft.reference);
  const times = timesOf(draft, lang);
  const personal = draft.kind === 'iftar' ? clean(draft.personal).slice(0, 80) : '';
  const arabic = cleanBlock(draft.arabic);
  const latin = cleanBlock(latinOf(draft, lang));
  const review = reviewOn(draft, lang) ? c.review : '';
  const source = sourceOf(draft, lang);

  const contentSlots: Slot[] = [];
  const add = (s: Slot | null) => {
    if (s && s.text.trim()) contentSlots.push(s);
  };
  add(slot({ id: 'kicker', role: 'kicker', text: kicker, rtl: lang === 'ar', maxFont: 28, minFont: 22, line: 1.35, maxLines: 1, flex: false, opacity: 1 }));
  add(slot({ id: 'greeting', role: 'title', text: draft.kind === 'iftar' ? 'رمضان مبارك' : '', rtl: true, maxFont: 56, minFont: 36, line: 1.7, maxLines: 1, flex: false, opacity: 1 }));
  add(slot({ id: 'title', role: 'title', text: title, rtl: rtlText(title, lang), maxFont: 40, minFont: 26, line: 1.3, maxLines: 3, flex: true, opacity: 1 }));
  add(slot({ id: 'times', role: 'times', text: times, rtl: lang === 'ar', maxFont: 32, minFont: 22, line: 1.35, maxLines: 2, flex: false, opacity: 1 }));
  add(slot({ id: 'personal', role: 'personal', text: personal, rtl: rtlText(personal, lang), maxFont: 28, minFont: 20, line: 1.35, maxLines: 2, flex: true, opacity: 1 }));
  add(
    slot({
      id: 'arabic',
      role: 'arabic',
      text: arabic,
      rtl: true,
      maxFont: SHARE_MAX_ARABIC,
      minFont: SHARE_MIN_ARABIC,
      line: 1.9,
      maxLines: 18,
      flex: true,
      opacity: 1,
    }),
  );
  add(slot({ id: 'latin', role: 'latin', text: latin, rtl: rtlText(latin, lang), maxFont: 34, minFont: 24, line: 1.45, maxLines: 10, flex: true, opacity: 1 }));
  add(slot({ id: 'review', role: 'review', text: review, rtl: lang === 'ar', maxFont: 24, minFont: 20, line: 1.3, maxLines: 1, flex: false, opacity: 1 }));

  const area = SHARE_CONTENT_LIMIT - SHARE_PAD_TOP;
  const laid = layoutSlots(contentSlots, area);
  const visible = laid.measured.map((m, i) => ({ slot: contentSlots[i], m })).filter((x) => x.m.lines.length);
  const stackH = visible.reduce((a, x) => a + x.m.height, 0) + 16 * Math.max(0, visible.length - 1);
  const offset = Math.max(0, Math.floor((area - Math.min(stackH, area)) / 2));
  let y = SHARE_PAD_TOP + offset;
  const blocks: CardBlock[] = [];
  for (const { slot: s, m } of visible) {
    blocks.push({
      id: s.id,
      role: s.role,
      text: m.lines.join('\n'),
      lines: m.lines,
      fontSize: m.fontSize,
      lineHeight: m.lineHeight,
      rtl: s.rtl,
      top: y,
      height: m.height,
      opacity: s.opacity,
    });
    y += m.height + 16;
  }
  const contentBottom = blocks.length ? blocks[blocks.length - 1].top + blocks[blocks.length - 1].height : SHARE_PAD_TOP;

  let sourceBlock: CardBlock | null = null;
  if (source) {
    const sm = measure(
      { id: 'source', role: 'source', text: source, rtl: rtlText(source, lang), maxFont: 22, minFont: 18, line: 1.35, maxLines: 3, flex: false, opacity: 1 },
      22,
    );
    const top = Math.max(SHARE_CONTENT_LIMIT + 8, SHARE_WATERMARK_TOP - 12 - sm.height);
    sourceBlock = {
      id: 'source',
      role: 'source',
      text: sm.lines.join('\n'),
      lines: sm.lines,
      fontSize: sm.fontSize,
      lineHeight: sm.lineHeight,
      rtl: rtlText(source, lang),
      top,
      height: sm.height,
      opacity: 1,
    };
    blocks.push(sourceBlock);
  }

  const wmFont = 26;
  const wmLh = 34;
  blocks.push({
    id: 'watermark',
    role: 'watermark',
    text: SHARE_WATERMARK,
    lines: [SHARE_WATERMARK],
    fontSize: wmFont,
    lineHeight: wmLh,
    rtl: false,
    top: SHARE_WATERMARK_TOP,
    height: wmLh,
    opacity: 0.72,
  });

  const arabicBlock = blocks.find((b) => b.role === 'arabic');
  return {
    kind: draft.kind,
    lang,
    rtl: lang === 'ar',
    dark,
    width: SHARE_CARD_W,
    height: SHARE_CARD_H,
    aspect: SHARE_CARD_ASPECT,
    watermark: SHARE_WATERMARK,
    watermarkTop: SHARE_WATERMARK_TOP,
    contentBottom,
    truncated: laid.truncated,
    arabicFontSize: arabicBlock?.fontSize ?? SHARE_MAX_ARABIC,
    kicker,
    title,
    times,
    personal,
    arabic: arabicBlock?.text ?? '',
    latin: blocks.find((b) => b.role === 'latin')?.text ?? '',
    review,
    source: sourceBlock?.text ?? '',
    blocks,
  };
}

/** Écarts de mise en page. Tableau vide = carte sûre. */
export function shareCardIssues(model: ShareCardModel): string[] {
  const issues: string[] = [];
  if (model.width !== SHARE_CARD_W || model.height !== SHARE_CARD_H) issues.push('size');
  if (model.width * 16 !== model.height * 9) issues.push('ratio');
  if (Math.abs(model.aspect - 9 / 16) > 1e-12) issues.push('aspect');
  if (model.watermark !== SHARE_WATERMARK) issues.push('watermark');
  const wm = model.blocks.filter((b) => b.role === 'watermark');
  if (wm.length !== 1 || wm[0].text !== SHARE_WATERMARK) issues.push('watermark-block');
  else {
    if (wm[0].top < SHARE_CONTENT_LIMIT) issues.push('watermark-high');
    if (wm[0].top + wm[0].height > model.height - 24) issues.push('watermark-low');
  }
  const mark = wm[0];
  for (const b of model.blocks) {
    if (b.top < 0 || b.height < 0) issues.push(`neg ${b.role}`);
    if (b.role !== 'watermark' && mark && b.top + b.height > mark.top + 0.5) issues.push(`overlap ${b.role}`);
    for (const line of b.lines) {
      if (textWidth(line, b.fontSize) > SHARE_INNER_W + 1) issues.push(`wide ${b.role}`);
    }
  }
  const ar = model.blocks.find((b) => b.role === 'arabic');
  if (ar && (ar.fontSize < SHARE_MIN_ARABIC || ar.fontSize > SHARE_MAX_ARABIC)) issues.push('arabic-size');
  if (ar && !ar.rtl) issues.push('arabic-rtl');
  if (model.contentBottom > SHARE_CONTENT_LIMIT + 0.5) issues.push('content-footer');
  return issues;
}

export function shareCardPlainText(model: ShareCardModel): string {
  return [model.kicker, model.title, model.times, model.personal, model.arabic, model.latin, model.review, model.source, SHARE_WATERMARK]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n');
}

function xml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Étoiles à 8 branches (deux carrés), coins du cadre. Géométrie seulement. */
export function cornerStars(): { cx: number; cy: number; r: number }[] {
  const m = 86;
  return [
    { cx: m, cy: m, r: 13 },
    { cx: SHARE_CARD_W - m, cy: m, r: 13 },
    { cx: m, cy: SHARE_CARD_H - m, r: 13 },
    { cx: SHARE_CARD_W - m, cy: SHARE_CARD_H - m, r: 13 },
  ];
}

export function cardPalette(dark: boolean): { bg: string; ink: string; muted: string; gold: string } {
  return dark
    ? { bg: '#0B1512', ink: '#ECE6D6', muted: '#A3ADA7', gold: '#D9B65C' }
    : { bg: '#FAF6EC', ink: '#1C1B18', muted: '#5F5A50', gold: '#8C6A1C' };
}

function blockFill(role: CardRole, pal: ReturnType<typeof cardPalette>): string {
  if (role === 'kicker' || role === 'watermark' || role === 'review') return pal.gold;
  if (role === 'source' || role === 'times') return pal.muted;
  return pal.ink;
}

/** SVG 1080×1920. Le filigrane est un nœud texte, jamais par-dessus le verset. */
export function shareCardSvg(model: ShareCardModel): string {
  const pal = cardPalette(model.dark);
  const texts = model.blocks.flatMap((b) =>
    b.lines.map((line, i) => {
      const y = (b.top + (i + 0.78) * b.lineHeight).toFixed(1);
      const weight = b.role === 'kicker' || b.role === 'title' || b.role === 'watermark' ? '700' : '400';
      const family = b.role === 'arabic' ? 'Amiri Quran, Amiri, serif' : 'system-ui, sans-serif';
      return `<text x="${SHARE_CARD_W / 2}" y="${y}" text-anchor="middle" direction="${b.rtl ? 'rtl' : 'ltr'}" fill="${blockFill(b.role, pal)}" fill-opacity="${b.opacity}" font-size="${b.fontSize}" font-family="${family}" font-weight="${weight}">${xml(line)}</text>`;
    }),
  );
  const stars =
    model.kind === 'iftar'
      ? cornerStars()
          .map(
            (s) =>
              `<g transform="translate(${s.cx} ${s.cy})" fill="none" stroke="${pal.gold}" stroke-width="2" opacity="0.55"><rect x="${-s.r}" y="${-s.r}" width="${s.r * 2}" height="${s.r * 2}"/><rect x="${-s.r}" y="${-s.r}" width="${s.r * 2}" height="${s.r * 2}" transform="rotate(45)"/></g>`,
          )
          .join('')
      : '';
  const inner = model.kind === 'iftar' ? `<rect x="52" y="52" width="${SHARE_CARD_W - 104}" height="${SHARE_CARD_H - 104}" fill="none" stroke="${pal.gold}" stroke-width="1.5" opacity="0.7"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${SHARE_CARD_W}" height="${SHARE_CARD_H}" viewBox="0 0 ${SHARE_CARD_W} ${SHARE_CARD_H}"><rect width="${SHARE_CARD_W}" height="${SHARE_CARD_H}" fill="${pal.bg}"/><rect x="36" y="36" width="${SHARE_CARD_W - 72}" height="${SHARE_CARD_H - 72}" fill="none" stroke="${pal.gold}" stroke-width="3"/>${inner}${stars}${texts.join('')}</svg>`;
}
