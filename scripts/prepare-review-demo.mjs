// Prépare le compte de démonstration App Review. N’écrit rien sans --apply.
// Aucun mot de passe dans ce fichier. N’utilise jamais la base hébergée par défaut.
// Usage :
//   node scripts/prepare-review-demo.mjs
//   ZIKRU_REVIEW_DEMO_EMAIL=… ZIKRU_REVIEW_PEER_EMAIL=… node scripts/prepare-review-demo.mjs --apply
import { readFileSync } from 'node:fs';

const apply = process.argv.includes('--apply');
const email = (process.env.ZIKRU_REVIEW_DEMO_EMAIL ?? '').trim().toLowerCase();
const peer = (process.env.ZIKRU_REVIEW_PEER_EMAIL ?? '').trim().toLowerCase();
const sql = readFileSync(new URL('../supabase/migrations/20261228180000_review_demo.sql', import.meta.url), 'utf8');

console.log('Compte de démonstration App Review — préparation locale, rien n’est envoyé tout seul.');
console.log('1. Créer deux utilisateurs Auth (démo + pair) dans le tableau de bord, sans coller de mot de passe ici.');
console.log('2. Poser un mot de passe uniquement sur le compte démo. Les autres comptes restent en code e-mail.');
console.log('3. Relire puis appliquer supabase/migrations/20261228180000_review_demo.sql sur une base de validation.');
console.log('4. select private.seed_review_demo(<email démo>, <email pair>);');
console.log('5. Pour retirer : select private.unseed_review_demo(<email démo>);');
console.log('Migration locale :', sql.includes('seed_review_demo') ? 'présente' : 'manquante');

if (!apply) {
  console.log('Mode aperçu. Relancer avec --apply seulement après validation de Mohamed, hors de cette passe.');
  process.exit(0);
}

if (!email || !peer || email.startsWith('your_') || peer.startsWith('your_')) {
  console.error('Renseigner ZIKRU_REVIEW_DEMO_EMAIL et ZIKRU_REVIEW_PEER_EMAIL. Aucune valeur par défaut.');
  process.exit(1);
}

console.error('Refus : cette passe n’applique rien sur une base. Utiliser le SQL après validation, sans secret dans le dépôt.');
process.exit(1);
