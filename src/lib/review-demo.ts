/**
 * Accès révision App Store : un seul e-mail de démonstration, lu depuis l’environnement.
 * Aucun mot de passe n’est stocké ici. Les autres comptes restent en code e-mail uniquement.
 */
import { env } from './config';

export function reviewDemoEmail(raw: string | undefined = process.env.EXPO_PUBLIC_REVIEW_DEMO_EMAIL): string | null {
  return env('EXPO_PUBLIC_REVIEW_DEMO_EMAIL', raw).value?.trim().toLowerCase() ?? null;
}

export function isReviewDemoEmail(email: string, raw?: string): boolean {
  const demo = reviewDemoEmail(raw);
  return !!demo && email.trim().toLowerCase() === demo;
}
