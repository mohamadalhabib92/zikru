import { L } from '@/lib/l10n';
import { hijriCalendar, runHijriSelfTests } from '@/lib/hijri';
import { useData } from '@/lib/data';
import { approvedOnly } from '@/lib/content';
import { METHODS } from '@/lib/prayer';
import { useSettings } from '@/lib/settings';
import { QURAN_TEXT_SOURCE, RECITATION_SOURCE, TRANSLATION_SOURCES } from '@/lib/quran-licenses';
import { showExampleMarks, storeRelease } from '@/lib/release-content';
import { Body, Card, H1, H2, Muted, Notice, Screen, Spacer } from '@/ui/kit';

export default function Sources() {
  const { s } = useSettings();
  const { content } = useData();
  const tests = runHijriSelfTests();
  const ok = tests.filter((x) => x.ok).length;
  const limitsFull = 'Zikru est un outil d’aide. Les horaires et la date hégirienne sont des calculs ; en cas de doute, référez-vous à votre mosquée ou à une autorité religieuse locale. Les contenus marqués « Exemple » doivent être validés par un référent avant publication.';
  const limits = showExampleMarks() ? limitsFull : limitsFull.split('. ').slice(0, -1).join('. ') + '.';
  return (
    <Screen>
      <H1>Sources & Méthodologie</H1>
      <H2>Horaires de prière</H2>
      <Card>
        <Body>Calcul astronomique local, sans réseau, avec la bibliothèque open-source « adhan » (Batoul Apps, licence MIT), algorithmes issus de « Astronomical Algorithms » (Jean Meeus).</Body>
        <Muted>Méthode active : {METHODS[s.method]}. Asr : {s.madhab === 'hanafi' ? 'ombre ×2 (Hanafi)' : 'ombre ×1 (majorité)'}. Règle hautes latitudes : recommandée par adhan selon la latitude.</Muted>
        {s.prayer?.highLat && s.prayer.highLat !== 'auto' ? <Muted>Règle hautes latitudes choisie dans les réglages : elle remplace la règle recommandée.</Muted> : null}
        <Muted>UOIF : Fajr 12°, Isha 12° (angles de la méthode « Union des organisations islamiques de France », repris par AlAdhan et PrayTimes). Ces angles sont débattus : vérifie avec ta mosquée locale.</Muted>
        <Muted>Ajustements (±30 min) et « Horaires de ma mosquée » : appliqués uniquement sur cet appareil, prioritaires sur le calcul.</Muted>
        <Muted>{L('Les heures sont affichées dans le fuseau de la ville choisie.')}</Muted>
      </Card>
      <Spacer />
      <H2>Qibla</H2>
      <Card>
        <Body>Azimut du grand cercle vers la Kaaba (21,4225° N, 39,8262° E), depuis le nord géographique.</Body>
        <Muted>La boussole du téléphone peut être perturbée par des objets métalliques : calibrez-la et vérifiez l’angle.</Muted>
      </Card>
      <Spacer />
      <H2>Calendrier hégirien</H2>
      <Card>
        <Body>Calendrier tabulaire arithmétique (cycle de 30 ans, 11 années abondantes, époque civile du 16 juillet 622 julien). Source unique : src/lib/hijri.ts.</Body>
        <Muted>Peut différer de ±1–2 jours de l’observation du croissant ou du calendrier Umm al-Qura : ajustez dans Réglages (actuel : {s.hijriOffset >= 0 ? '+' : ''}{s.hijriOffset} j).</Muted>
        <Muted>Option Umm al-Qura (Réglages) : tables de l’appareil (Intl, hors ligne), utilisées seulement si elles passent un auto-contrôle ; sinon repli tabulaire. Actuel : {hijriCalendar() === 'umalqura' ? 'Umm al-Qura' : L('tabulaire')}.</Muted>
        <Muted>Mode Ramadan : le 1er (et le dernier) jour de jeûne se confirment selon votre mosquée ; la confirmation ajuste ce décalage, source unique de l’app.</Muted>
        <Muted>Auto-tests (dates limites 29/30, années abondantes, passage d’année) : {ok}/{tests.length} réussis.</Muted>
      </Card>
      <Spacer />
      <H2>Coran</H2>
      <Card>
        <Body>Texte arabe embarqué pour la lecture et la recherche hors-ligne : Tanzil Quran Text (Simple, version 1.1), © 2007-2026 Tanzil Project, licence Creative Commons Attribution 3.0, reproduit sans modification. Source et mises à jour : tanzil.net.</Body>
        {storeRelease() ? <Muted>{L('Dans la version store, seules les traductions du domaine public confirmées sont proposées : texte arabe et Pickthall.')}</Muted> : <Muted>Lecture en ligne et traductions (Muhammad Hamidullah, Bubenheim & Elyas, Marmaduke Pickthall — domaine public) : api.alquran.cloud. La traduction n’est pas incluse dans l’app : elle est téléchargée à votre demande puis conservée sur l’appareil.</Muted>}
        <Muted>La recherche ignore les voyelles et signes (tashkīl), le tatwīl et les variantes de alif, hamza, yā’ et tā’ marbūṭa.</Muted>
        <Body>Lecture en écriture uthmanie (riwaya Hafs ‘an ‘Asim) : Tanzil Quran Text (Uthmani, version 1.1), © Tanzil Project, CC BY 3.0, reproduit sans modification. Découpage en juz’, hizb, quarts, pages du mushaf de Médine (604) et sajdas : métadonnées Tanzil (CC BY 3.0).</Body>
        <Muted>Police : Amiri Quran (Khaled Hosny), licence SIL Open Font License 1.1.</Muted>
        <Muted>Récitations diffusées verset par verset à l’écoute, jamais incluses dans l’app : EveryAyah.com, avec secours cdn.islamic.network (Islamic Network). Les droits des récitations appartiennent à leurs récitateurs et éditeurs. Les récitateurs Warsh sont proposés en audio ; le texte affiché reste celui de Hafs (aucun texte Warsh sous licence libre vérifiée n’est intégré).</Muted>
        {storeRelease() ? null : <Muted>Translittération et tafsirs (At-Tafsir al-Muyassar, Jalalayn) : api.alquran.cloud ; Tafsir as-Sa‘di et Ibn Kathir abrégé : api.quran.com. Chargés à la demande ; un tafsir est une explication humaine, pas le texte révélé.</Muted>}
        <Muted>Mémorisation : répétition espacée SM-2 (P. Wozniak, 1987) organisée en sabaq, sabqi et manzil. Toutes vos données (marque-pages, notes, khatma, mémorisation) restent sur l’appareil.</Muted>
      </Card>
      <Spacer />
      <H2>Licences du Coran (texte, traductions, audio)</H2>
      <Card>
        <Body>{L('Statut de chaque source utilisée par le lecteur. « Licence non confirmée » : consultable avec sa source affichée, mais jamais incrustée dans une image partagée tant que la licence n’est pas confirmée.')}</Body>
        {[QURAN_TEXT_SOURCE, ...Object.values(TRANSLATION_SOURCES), RECITATION_SOURCE].map((x) => (
          <Muted key={x.id}>
            {`• ${x.name} — ${x.by} : ${x.licence} (${L(x.status === 'verified' ? 'vérifiée' : 'licence non confirmée')})`}
          </Muted>
        ))}
        <Muted>Téléchargements audio hors ligne : copies privées sur votre appareil, jamais partagées ni renvoyées ; supprimables à tout moment (Coran → Téléchargements audio).</Muted>
        <Muted>Recherche phonétique : la translittération est une aide pour retrouver un verset ; elle peut contenir des irrégularités, le texte arabe reste la référence.</Muted>
      </Card>
      <Spacer />
      <H2>Textes et traductions</H2>
      <Card>
        <Body>Seuls les contenus au statut « approuvé » sont affichés ; chacun cite sa source. Les textes arabes conservent leurs diacritiques. Aucune traduction religieuse n’est générée par l’app.</Body>
        {approvedOnly(content).map((c) => (
          <Muted key={c.id}>
            • {c.transliteration ?? c.arabic} — {c.source}
          </Muted>
        ))}
        <Muted>Traductions approuvées : aucune pour le moment (liste à fournir).</Muted>
      </Card>
      <Spacer />
      <Notice tone="warning" title="Limites et responsabilité" text={limits} />
    </Screen>
  );
}
