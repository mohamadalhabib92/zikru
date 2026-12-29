import { KnowledgeList } from '@/components/zikru/KnowledgeList';
import { shownHadiths } from '@/lib/content-meta';
import { HADITHS_EN } from '@/lib/i18n-content/knowledge';
import { L } from '@/lib/l10n';

export default function Hadiths() {
  return (
    <KnowledgeList
      items={shownHadiths()}
      i18n={HADITHS_EN}
      set="hadiths"
      title="Hadiths"
      ar="الأحاديث النبوية"
      sub={L("Collection choisie · références vérifiables")}
      color="#7C4DDB"
      icon="library"
      note={L("Hadiths très connus, référencés selon la numérotation de sunnah.com. Le badge de chaque carte reprend le jugement publié (sunnah.com / dorar.net) avec le nom du savant ; si les jugements divergent, c’est signalé. Contenu à valider par une personne de savoir. Traductions françaises indicatives (sens), rédigées pour l’app.")}
    />
  );
}
