import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { TvBack, TvButton, TvMuted, TvPremiumGate, TvRow, TvScroll, TvTitle } from '@/components/tv/ui';
import { L } from '@/lib/l10n';
import {
  DEFAULT_MOSQUE_RADIUS_M,
  MOSQUE_CACHE_KEY,
  MOSQUE_RADII_M,
  fetchNearbyMosques,
  formatDistanceM,
  roundCoord,
  type Mosque,
  type MosqueCache,
  type MosqueRadiusM,
} from '@/lib/mosques';
import { useSettings } from '@/lib/settings';
import { loadJSON, saveCacheJSON } from '@/lib/storage';

export default function TvMosques() {
  return (
    <TvPremiumGate feature="prayers">
      <TvMosquesBody />
    </TvPremiumGate>
  );
}

function TvMosquesBody() {
  const { s } = useSettings();
  const [radius, setRadius] = useState<MosqueRadiusM>(DEFAULT_MOSQUE_RADIUS_M);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [stale, setStale] = useState(false);
  const [mosques, setMosques] = useState<Mosque[]>([]);

  const search = useCallback(
    async (force = false) => {
      const cache = await loadJSON<MosqueCache | null>(MOSQUE_CACHE_KEY, null);
      const result = await fetchNearbyMosques({
        lat: s.place.lat,
        lng: s.place.lng,
        radiusM: radius,
        lang: s.lang,
        fallbackName: L('Mosquée'),
        cache,
        force,
      });
      if (result.ok) {
        setMosques(result.mosques);
        setStale(result.stale);
        setFailed(false);
        if (result.source === 'network') {
          await saveCacheJSON(MOSQUE_CACHE_KEY, { at: Date.now(), lat: roundCoord(s.place.lat), lng: roundCoord(s.place.lng), radiusM: radius, mosques: result.mosques });
        }
      } else {
        setMosques([]);
        setFailed(true);
        setStale(false);
      }
      setLoading(false);
    },
    [radius, s.lang, s.place.lat, s.place.lng],
  );

  useEffect(() => {
    let live = true;
    void loadJSON<MosqueCache | null>(MOSQUE_CACHE_KEY, null).then((cache) => {
      if (!live) return;
      void fetchNearbyMosques({
        lat: s.place.lat,
        lng: s.place.lng,
        radiusM: radius,
        lang: s.lang,
        fallbackName: L('Mosquée'),
        cache,
        force: false,
      }).then((result) => {
        if (!live) return;
        if (result.ok) {
          setMosques(result.mosques);
          setStale(result.stale);
          setFailed(false);
          if (result.source === 'network') {
            void saveCacheJSON(MOSQUE_CACHE_KEY, {
              at: Date.now(),
              lat: roundCoord(s.place.lat),
              lng: roundCoord(s.place.lng),
              radiusM: radius,
              mosques: result.mosques,
            });
          }
        } else {
          setMosques([]);
          setFailed(true);
          setStale(false);
        }
        setLoading(false);
      });
    });
    return () => {
      live = false;
    };
  }, [radius, s.lang, s.place.lat, s.place.lng]);

  return (
    <TvScroll>
      <TvTitle>{L('Localisateur de mosquées')}</TvTitle>
      <TvMuted>
        {L('Autour de {place}', { place: s.place.label })} · {L('Sur le téléviseur, la recherche utilise la ville déjà choisie pour les horaires, sans GPS.')}
      </TvMuted>
      <TvMuted>{L('Les horaires restent calculés sur l’appareil. Pour lister les mosquées, des coordonnées arrondies (~100 m) sont envoyées à OpenStreetMap (Overpass). Zikru n’a pas de serveur de localisation et n’enregistre pas votre position.')}</TvMuted>
      <TvRow>
        {MOSQUE_RADII_M.map((r) => (
          <TvButton key={r} label={r === 2000 ? L('2 km') : r === 5000 ? L('5 km') : r === 10000 ? L('10 km') : L('25 km')} badge={radius === r ? L('Maintenant') : undefined} onPress={() => { if (r === radius) return; setLoading(true); setRadius(r); }} />
        ))}
      </TvRow>
      {loading ? <TvMuted>{L('Recherche des mosquées…')}</TvMuted> : null}
      {stale && !loading ? <TvMuted>{L('Derniers résultats enregistrés')}</TvMuted> : null}
      {failed && !loading ? (
        <>
          <TvMuted>{L('Hors ligne ou réseau faible. Aucune mosquée n’est inventée. Réessayez lorsque la connexion revient.')}</TvMuted>
          <TvRow>
            <TvButton preferred label={L('Réessayer')} onPress={() => { setLoading(true); void search(true); }} />
            <TvBack />
          </TvRow>
        </>
      ) : null}
      {!loading && !failed && mosques.length === 0 ? <TvMuted>{L('Aucune mosquée trouvée dans ce rayon.')}</TvMuted> : null}
      {!loading && mosques.length > 0 ? (
        <TvRow>
          {mosques.slice(0, 12).map((m) => (
            <TvButton key={m.id} label={m.name} hint={`${formatDistanceM(m.distanceM)}${m.address ? ` · ${m.address}` : ''}`} onPress={() => {}} />
          ))}
        </TvRow>
      ) : null}
      <TvRow>
        <TvButton label={L('Réessayer')} onPress={() => { setLoading(true); void search(true); }} />
        <TvButton label={L('Horaires de prière')} onPress={() => router.replace('/tv/prayers')} />
        <TvBack />
      </TvRow>
    </TvScroll>
  );
}
