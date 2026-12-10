import { useState } from 'react';
import { router } from 'expo-router';
import { usePremium } from '@/lib/premium';
import { canMemorizeSurah } from '@/lib/hifz-access';
import { isPremiumActive } from '@/lib/premium-logic';
import { L, useUiLang } from '@/lib/l10n';
import { Sheet } from '@/components/quran/Sheet';
import { readerPalette } from '@/components/quran/palette';
import { Button } from '@/ui/kit';
import { Text } from '@/ui/Text';

const TITLE = 'Cette sourate se mémorise avec Zikru Premium.';
const BODY = 'Al-Fatiha et le juz’ ‘Amma restent gratuits, avec tous les outils. Vos versets déjà commencés restent enregistrés. Vous pourrez continuer après l’achat.';
const SEE = 'Voir Zikru Premium';
const LATER = 'Pas maintenant';
const ONLY = 'Lecture seule pour l’instant.';

/** Autres langues d’interface, en plus du catalogue en / ar / de. */
const EXTRA: Record<string, Record<string, string>> = {
  tr: {
    [TITLE]: 'Bu sure Zikru Premium ile ezberlenir.',
    [BODY]: 'Fatiha ve Cüz Amma, tüm araçlarla ücretsiz kalır. Başladığınız ayetler durur. Satın alınca devam edebilirsiniz.',
    [SEE]: 'Zikru Premium’u görün',
    [LATER]: 'Şimdi değil',
    [ONLY]: 'Şimdilik yalnızca okunur.',
  },
  ur: {
    [TITLE]: 'یہ سورت زکرو پریمیم سے حفظ ہوتی ہے۔',
    [BODY]: 'الفاتحہ اور جز عمّہ تمام اوزاروں کے ساتھ مفت رہتے ہیں۔ جو آیات شروع کر چکے ہیں وہ محفوظ رہتی ہیں۔ خریدنے کے بعد جاری رکھا جا سکتا ہے۔',
    [SEE]: 'زکرو پریمیم دیکھیں',
    [LATER]: 'ابھی نہیں',
    [ONLY]: 'ابھی صرف پڑھنے کے لیے۔',
  },
  id: {
    [TITLE]: 'Surah ini dihafal dengan Zikru Premium.',
    [BODY]: 'Al-Fatiha dan Juz Amma tetap gratis, dengan semua alat. Ayat yang sudah dimulai tetap tersimpan. Anda dapat melanjutkan setelah pembelian.',
    [SEE]: 'Lihat Zikru Premium',
    [LATER]: 'Nanti saja',
    [ONLY]: 'Hanya baca untuk saat ini.',
  },
  fa: {
    [TITLE]: 'این سوره با زکرو پریمیوم حفظ می‌شود.',
    [BODY]: 'فاتحه و جزء عمّ همه ابزارها را رایگان نگه می‌دارند. آیه‌هایی که شروع کرده‌اید می‌مانند. پس از خرید می‌توانید ادامه دهید.',
    [SEE]: 'زکرو پریمیوم را ببینید',
    [LATER]: 'حالا نه',
    [ONLY]: 'فعلاً فقط خواندنی.',
  },
  ha: {
    [TITLE]: 'Ana haddace wannan sura da Zikru Premium.',
    [BODY]: 'Al-Fatiha da Juz Amma suna kasancewa kyauta, tare da duk kayan aiki. Ayoyin da kuka fara suna nan. Za ku iya ci gaba bayan siye.',
    [SEE]: 'Duba Zikru Premium',
    [LATER]: 'Ba yanzu ba',
    [ONLY]: 'Karatu kawai yanzu.',
  },
  sw: {
    [TITLE]: 'Sura hii inahifadhiwa na Zikru Premium.',
    [BODY]: 'Al-Fatiha na Juz Amma hubaki bure, pamoja na zana zote. Aya ulizoanza hubaki. Unaweza kuendelea baada ya ununuzi.',
    [SEE]: 'Ona Zikru Premium',
    [LATER]: 'Sio sasa',
    [ONLY]: 'Kusoma tu kwa sasa.',
  },
  es: {
    [TITLE]: 'Esta sura se memoriza con Zikru Premium.',
    [BODY]: 'Al-Fatiha y el yuz Amma siguen gratis, con todas las herramientas. Lo que ya empezó sigue guardado. Podrá continuar después de la compra.',
    [SEE]: 'Ver Zikru Premium',
    [LATER]: 'Ahora no',
    [ONLY]: 'Solo lectura por ahora.',
  },
  it: {
    [TITLE]: 'Questa sura si memorizza con Zikru Premium.',
    [BODY]: 'Al-Fatiha e il juz’ ‘Amma restano gratuiti, con tutti gli strumenti. I versetti già iniziati restano salvati. Si può continuare dopo l’acquisto.',
    [SEE]: 'Vedi Zikru Premium',
    [LATER]: 'Non ora',
    [ONLY]: 'Solo lettura per ora.',
  },
  pt: {
    [TITLE]: 'Esta sura memoriza-se com o Zikru Premium.',
    [BODY]: 'Al-Fatiha e o juz Amma continuam gratuitos, com todas as ferramentas. Os versículos já começados ficam guardados. Pode continuar depois da compra.',
    [SEE]: 'Ver Zikru Premium',
    [LATER]: 'Agora não',
    [ONLY]: 'Só leitura por agora.',
  },
  ff: {
    [TITLE]: 'Ndee suraa hifzete e Zikru Premium.',
    [BODY]: 'Al-Fatiha e juz Amma keddii tawa, e kuugal fuu. Aayaaji puɗɗii keddii. Aɗa waawi jokkude caggal soodgol.',
    [SEE]: 'Yiy Zikru Premium',
    [LATER]: 'Wonaa jooni',
    [ONLY]: 'Janngugol tan jooni.',
  },
  wo: {
    [TITLE]: 'Suura bii dañ koy denc ci Zikru Premium.',
    [BODY]: 'Al-Fatiha ak juz Amma des nañu ci gratis, ak jumtukaay yépp. Aaya yi nga tambali des nañu. Mën nga kontine gannaaw jënd.',
    [SEE]: 'Gis Zikru Premium',
    [LATER]: 'Du léegi',
    [ONLY]: 'Jàng rekk léegi.',
  },
};

function line(fr: string, lang: string): string {
  return EXTRA[lang]?.[fr] ?? L(fr);
}

export function useHifzLock(surah: number) {
  const p = usePremium();
  const premium = isPremiumActive(p.record);
  const [open, setOpen] = useState(false);
  const guard = (run: () => void) => {
    if (!p.ready) return false;
    if (!canMemorizeSurah(surah, isPremiumActive(p.record))) {
      setOpen(true);
      return false;
    }
    run();
    return true;
  };
  return { allowed: p.ready ? canMemorizeSurah(surah, premium) : true, locked: p.ready && !canMemorizeSurah(surah, premium), open, setOpen, guard };
}

export function HifzLockSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const lang = useUiLang();
  const pal = readerPalette('auto');
  return (
    <Sheet visible={visible} onClose={onClose} title={line(TITLE, lang)} pal={pal}>
      <Text style={{ color: pal.ink, fontSize: 16, lineHeight: 24 }}>{line(BODY, lang)}</Text>
      <Text style={{ color: pal.muted, marginTop: 8 }}>{line(ONLY, lang)}</Text>
      <Button title={line(SEE, lang)} icon="lock-closed-outline" onPress={() => { onClose(); router.push('/premium'); }} />
      <Button title={line(LATER, lang)} variant="secondary" onPress={onClose} />
    </Sheet>
  );
}
