import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { backendConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from './backend';
import { supabaseAuthStorage } from './supabase-auth-storage.native';

/** Client Supabase natif : session dans le trousseau sécurisé, liens magiques via zikru://auth-callback (PKCE). */
export const supabase: SupabaseClient | null = backendConfigured
  ? createClient(SUPABASE_URL.value!, SUPABASE_ANON_KEY.value!, {
      auth: { storage: supabaseAuthStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
    })
  : null;

// Rafraîchissement du jeton uniquement au premier plan (recommandation Supabase pour React Native).
if (supabase) {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Même interface que le web (src/lib/supabase.ts) : ici le client est créé d'emblée. */
export const supabaseConfigured = backendConfigured;
export const getSupabase = (): Promise<SupabaseClient | null> => Promise.resolve(supabase);

export const AUTH_REDIRECT = 'zikru://auth-callback';
